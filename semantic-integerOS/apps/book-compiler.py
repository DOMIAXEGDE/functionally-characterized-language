"""Compile Book Weaver's Matrix session with the repository's native PDF renderer."""

import ast
import functools
import importlib.util
import json
import math
import operator
import os
import re
import sys
import tempfile
import threading
from pathlib import Path


HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "PDF_out" / "pdf-widget-matrix-v3.py"
spec = importlib.util.spec_from_file_location("book_weaver_matrix", SOURCE)
matrix = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = matrix
spec.loader.exec_module(matrix)


def write_catalog():
    kernel = matrix.WhiteboardKernel()
    catalog = kernel.registry.to_session_records()
    for template in catalog.values():
        template.pop("modified_at", None)
    records = {
        "TEMPLATES": catalog,
        "PAPER_SIZES": matrix.PAPER_SIZES_MM,
        "DEFAULT_PAGE": matrix.default_page_model(),
        "DEFAULT_EXPORT": matrix.DEFAULT_EXPORT_SETTINGS,
    }
    content = "// Generated from PDF Widget Matrix v3 by book-compiler.py --catalog.\n"
    for name, value in records.items():
        content += f"export const {name} = " + json.dumps(value, ensure_ascii=False, indent=2) + ";\n"
    (HERE / "book-matrix-catalog.js").write_text(content, encoding="utf-8", newline="\n")


# The desktop reference evaluates graph equations with Python eval. HTTP graph
# inputs are numeric expressions. Interpret only their arithmetic and math calls.
FUNCTIONS = {name: getattr(math, name) for name in (
    "sin cos tan asin acos atan atan2 sinh cosh tanh exp expm1 log log2 log10 "
    "sqrt fabs ceil floor degrees radians hypot copysign fmod trunc"
).split()}
FUNCTIONS.update(abs=abs, min=min, max=max, pow=math.pow, round=round)
OPERATORS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
             ast.Div: operator.truediv, ast.FloorDiv: operator.floordiv,
             ast.Mod: operator.mod, ast.Pow: math.pow}


@functools.lru_cache(maxsize=256)
def equation(source):
    if len(source) > 512:
        raise ValueError("Graph equation is too long.")
    node = ast.parse(source.strip(), mode="eval").body
    if sum(1 for _ in ast.walk(node)) > 100:
        raise ValueError("Graph equation is too complex.")
    return node


def numeric_expression(source, _globals, variables):
    def value(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            return float(node.value)
        if isinstance(node, ast.Name) and node.id in ("x", "y", "z", "t"):
            return float(variables[node.id])
        if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id == "math":
            if node.attr in ("pi", "e", "tau"):
                return getattr(math, node.attr)
        if isinstance(node, ast.BinOp) and type(node.op) in OPERATORS:
            return OPERATORS[type(node.op)](value(node.left), value(node.right))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            return value(node.operand) * (-1 if isinstance(node.op, ast.USub) else 1)
        if isinstance(node, ast.Call) and not node.keywords:
            fn = node.func
            if isinstance(fn, ast.Attribute) and isinstance(fn.value, ast.Name) and fn.value.id == "math":
                name = fn.attr
            elif isinstance(fn, ast.Name):
                name = fn.id
            else:
                raise ValueError("Unsupported graph function.")
            if name in FUNCTIONS:
                return FUNCTIONS[name](*(value(arg) for arg in node.args))
        raise ValueError("Unsupported graph expression.")
    return value(equation(str(source)))


original_environment = matrix.build_widget_exec_environment


def stock_environment(*args):
    return {**original_environment(*args), "eval": numeric_expression}


matrix.eval = numeric_expression
matrix.build_widget_exec_environment = stock_environment


def page_color(api, value, fallback="#111111"):
    # Accept named and CSS colours without ReportLab's optional expression parser.
    if not value:
        return None
    text = str(value).strip().lower()
    if re.fullmatch(r"#[0-9a-f]{3}|#[0-9a-f]{6}", text):
        if len(text) == 4:
            text = "#" + "".join(ch * 2 for ch in text[1:])
        return api.colors.HexColor(text)
    named = api.colors.getAllNamedColors().get(text)
    if named is not None:
        return named
    return api.colors.cssParse(text) or api.colors.HexColor(fallback)


matrix.WidgetRuntimePDFAPI._color = page_color


DRAW_OPERATIONS = {
    "draw_text", "draw_line", "draw_polyline", "draw_rectangle", "draw_oval",
    "draw_polygon", "draw_grid", "draw_axes", "draw_code_block", "draw_vector",
}


def draw_commands(program, widget, page, session):
    """Read straight-line Matrix drawing instructions as data, without running Python."""
    def argument(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float, bool, str, type(None)):
            return node.value
        if isinstance(node, ast.Name) and node.id in values:
            return values[node.id]
        if isinstance(node, (ast.List, ast.Tuple)):
            return [argument(item) for item in node.elts]
        if isinstance(node, ast.Dict):
            return {argument(k): argument(v) for k, v in zip(node.keys, node.values)}
        if isinstance(node, ast.Subscript):
            return argument(node.value)[argument(node.slice)]
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "get":
            mapping = argument(node.func.value)
            if isinstance(mapping, dict) and len(node.args) in (1, 2) and not node.keywords:
                return mapping.get(*(argument(item) for item in node.args))
        if isinstance(node, ast.BinOp) and type(node.op) in OPERATORS:
            return OPERATORS[type(node.op)](float(argument(node.left)), float(argument(node.right)))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            return float(argument(node.operand)) * (-1 if isinstance(node.op, ast.USub) else 1)
        raise ValueError("unsupported drawing argument")

    try:
        tree = ast.parse(program)
        fn, = [item for item in tree.body if isinstance(item, ast.FunctionDef) and item.name == "draw"]
        args = [arg.arg for arg in fn.args.args]
        if len(args) != 4 or len(fn.body) > 256 or fn.decorator_list:
            raise ValueError("invalid drawing function")
        values = dict(zip(args[1:], (widget, page, session)))
        commands = []
        for stmt in fn.body:
            if isinstance(stmt, ast.Assign) and len(stmt.targets) == 1 and isinstance(stmt.targets[0], ast.Name):
                values[stmt.targets[0].id] = argument(stmt.value)
                continue
            if isinstance(stmt, ast.Pass) or isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant):
                continue
            if not isinstance(stmt, ast.Expr) or not isinstance(stmt.value, ast.Call):
                raise ValueError("expected a drawing call")
            call = stmt.value
            fn = call.func
            if not (isinstance(fn, ast.Attribute) and fn.attr in DRAW_OPERATIONS
                    and isinstance(fn.value, ast.Name) and fn.value.id == args[0]):
                raise ValueError("unknown drawing operation")
            commands.append((fn.attr, [argument(item) for item in call.args],
                             {kw.arg: argument(kw.value) for kw in call.keywords}))
        return commands
    except (SyntaxError, KeyError, ArithmeticError, TypeError, ValueError, IndexError) as exc:
        raise ValueError(f"{widget['name']}: this Python program requires the local Matrix application. "
                         "Browser compilation supports straight-line api.draw_* calls and property lookups.") from exc


class BrowserKernel(matrix.WhiteboardKernel):
    def __init__(self):
        super().__init__()
        self.draw_plans = {}

    def _execute_widget_program_for_export(self, api, widget, page, mode="draw"):
        if widget["widget_id"] not in self.draw_plans:
            return super()._execute_widget_program_for_export(api, widget, page, mode)
        for operation, args, kwargs in self.draw_plans[widget["widget_id"]]:
            getattr(api, operation)(*args, **kwargs)


def check_widget(widget, template):
    # Native hooks can only ever see installed, repository-owned code.
    widget["program"] = template.program
    props = widget.setdefault("properties", {})
    kind = template.kind
    if kind == "png_image" and props.get("path") and not props.get("data_base64"):
        filename = re.split(r"[/\\]", props["path"])[-1]
        raise ValueError(f'Embed the PNG "{filename}" in the Compile tab, then retry the PDF.')
    if kind == "png_image":
        props["path"] = ""
        if props.get("data_base64"):
            import base64
            import io
            from PIL import Image
            with Image.open(io.BytesIO(base64.b64decode(props["data_base64"], validate=True)), formats=["PNG"]) as img:
                if img.width * img.height > 24_000_000:
                    raise ValueError("Embedded PNG exceeds 24 megapixels.")
            if int(widget.get("width", 360)) * int(widget.get("height", 240)) > 24_000_000:
                raise ValueError("Reduce the output image box to 24 megapixels or less.")
    if kind == "table" and max(1, int(props.get("rows", 5))) * max(1, int(props.get("cols", 5))) > 10000:
        raise ValueError("Tables may contain up to 10,000 cells.")
    if not 1 <= int(props.get("tab_size", 4)) <= 64:
        raise ValueError("Code tab size must be between 1 and 64.")
    if kind == "graph2d" and int(props.get("samples", 200)) > 20000:
        raise ValueError("Use at most 20,000 graph samples.")
    if kind in ("crossword", "wordsearch"):
        for field in ("grid_size", "max_grid_size", "max_attempts"):
            if int(props.get(field) or 1) > 100:
                raise ValueError(f"Puzzle {field} exceeds 100.")
        words = props.get("source_words") or props.get("words") or props.get("entries") or []
        if len(words) > 300 or any(len(str(word)) > 1024 for word in words):
            raise ValueError("Puzzle source exceeds the browser compiler's size limit.")
    for name in ("width", "height"):
        if not 16 <= int(widget.get(name, 240)) <= 32768:
            raise ValueError(f"Widget {name} must be between 16 and 32,768 pixels.")


def compile_book(request, output):
    raw = request["book"]
    if raw.get("schema") != matrix.SCHEMA or not raw.get("pages"):
        raise ValueError("Expected a PDF Widget Matrix book with at least one page.")
    options = {**raw.get("export_settings", {}).get("pdf", {}), **request.get("options", {})}
    if options.get("one_file_per_page"):
        raise ValueError("Choose a combined PDF or compile a single page.")
    pages = raw["pages"]
    selection = str(options.get("page_range", "all")).strip().lower()
    # Bound range expansion before using the reference parser.
    if selection not in ("", "all") and (not re.fullmatch(r"[0-9,;\s-]+", selection)
            or any(int(n) < 1 or int(n) > len(pages) for n in re.findall(r"\d+", selection))):
        raise ValueError(f"Choose pages between 1 and {len(pages)}.")
    indexes = set(matrix.parse_page_range_spec(selection, len(pages)))
    selected = [page for i, page in enumerate(pages) if i in indexes]
    kernel = BrowserKernel()
    ids = set()
    for page in selected:
        for widget in page["widgets"]:
            if not widget.get("visible", True) and options.get("exclude_hidden_widgets", True):
                continue
            kind = widget["kind"]
            wid = widget["widget_id"]
            if not isinstance(wid, str) or wid in ids:
                raise ValueError("Widget IDs must be unique.")
            ids.add(wid)
            if kind not in kernel.registry.templates:
                kernel.registry.register_widget(kernel.registry.validate_kind(kind), kind, 240, 160)
            template = kernel.registry.get(kind)
            matrix.upgrade_stock_code_program(widget)
            if widget.get("program") not in (None, template.program):
                kernel.draw_plans[wid] = draw_commands(widget["program"], widget, page, raw)
            check_widget(widget, template)
        page["widgets"] = [w for w in page["widgets"] if w.get("visible", True) or not options.get("exclude_hidden_widgets", True)]
    # The validator reads records, while the local app's load() would install
    # untrusted templates and execute their migration hooks.
    kernel.session = kernel.validate_session({**raw, "pages": selected, "widget_templates": {}, "plugins": {}})
    for page in kernel.session["pages"]:
        if max(page["width_px"], page["height_px"]) > 32768:
            raise ValueError("A compiled page can be at most 32,768 pixels on either side.")
        for widget in page["widgets"]:
            if widget["kind"] in ("wordsearch", "crossword") and widget["widget_id"] not in kernel.draw_plans:
                kernel.execute_widget_lifecycle_hook(widget, page, "validate")
    result = kernel.export_pdf(str(output), options=options)
    if result["warnings"]:
        raise ValueError("PDF rendering failed: " + "; ".join(result["warnings"][:4]))


def main():
    if sys.argv[1:] == ["--catalog"]:
        write_catalog()
        return
    if len(sys.argv) != 1:
        raise ValueError("Unexpected compiler arguments.")
    timer = threading.Timer(45, lambda: os._exit(124))
    timer.daemon = True
    timer.start()
    try:
        request = json.load(sys.stdin.buffer)
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "book.pdf"
            compile_book(request, output)
            sys.stdout.buffer.write(output.read_bytes())
    finally:
        timer.cancel()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.stderr.buffer.write(str(exc).encode("utf-8", errors="replace"))
        sys.exit(1)
