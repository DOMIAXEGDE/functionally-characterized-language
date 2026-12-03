"""Compare actual code-widget canvas text with the vector text in an exported PDF."""
import importlib.util
from pathlib import Path
import sys
import tempfile
import tkinter as tk
from tkinter import font as tkfont
import unittest

try:
    from pypdf import PdfReader
    import reportlab
except ImportError:
    PdfReader = None

SPEC = importlib.util.spec_from_file_location("pdf_matrix_v3_code_test", Path(__file__).with_name("pdf-widget-matrix-v3.py"))
APP = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = APP
SPEC.loader.exec_module(APP)
BODY = "#13579b"
GUTTER = "#5b3175"


def pdf_text_runs(page):
    """Read decoded PDF text, baselines, active font and fill colour via pypdf."""
    result = []
    colour, hscale = (0, 0, 0), 1.0
    shown = False
    stack = []

    def operator(op, args, cm, tm):
        nonlocal colour, hscale, shown
        if op == b"q":
            stack.append((colour, hscale))
        elif op == b"Q" and stack:
            colour, hscale = stack.pop()
        elif op == b"rg":
            colour = tuple(round(float(v) * 255) for v in args)
        elif op == b"g":
            colour = (round(float(args[0]) * 255),) * 3
        elif op == b"Tz":
            hscale = float(args[0]) / 100
        elif op == b"BT":
            shown = False
        elif op in {b"Tj", b"TJ"}:
            shown = True

    def visit(text, cm, tm, font, size):
        nonlocal shown
        text = text.rstrip("\r\n")
        # extract_text infers a space for the jump from gutter to body,
        # even though the PDF has not shown any glyphs for that run yet.
        if text and shown:
            result.append(dict(text=text, x=tm[4] * cm[0] + tm[5] * cm[2] + cm[4],
                               y=tm[4] * cm[1] + tm[5] * cm[3] + cm[5], font=font, size=size,
                               colour="#" + "".join(f"{v:02x}" for v in colour),
                               hscale=hscale * tm[0] * cm[0]))
            shown = False

    page.extract_text(visitor_operand_before=operator, visitor_text=visit)
    return result


def fixed_width(run):
    """Font units per printable ASCII glyph, for base-14 Courier or embedded simple fonts."""
    font = run["font"]
    if str(font.get("/BaseFont", "")).startswith("/Courier"):
        return 600.0
    widths, first = font.get("/Widths"), int(font.get("/FirstChar", 0))
    if widths is not None:
        widths = widths.get_object()
        printable = {round(float(widths[c - first]), 2) for c in range(32, 127) if 0 <= c - first < len(widths)}
        if len(printable) == 1:
            return printable.pop()
    raise AssertionError(f"Code is not in a fixed-width PDF font: {font.get('/BaseFont')}")


@unittest.skipUnless(PdfReader is not None, "PDF checks require ReportLab and pypdf")
class CodeExportTests(unittest.TestCase):
    def setUp(self):
        self.kernel = APP.WhiteboardKernel()

    def code(self, source, *, width=600, height=360, **settings):
        return self.kernel.create_widget("code-block", x=30, y=44, overrides={
            "width": width, "height": height, "properties": {
                "code": source, "text_fill": BODY, "line_number_fill": GUTTER, **settings,
            }})

    def export(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "code.pdf"
            result = self.kernel.export_pdf(str(path), options={"include_metadata": False})
            self.assertEqual(result["warnings"], [])
            with path.open("rb") as handle:
                page = PdfReader(handle).pages[0]
                return pdf_text_runs(page), tuple(float(v) for v in (page.mediabox.width, page.mediabox.height))

    def test_every_printable_ascii_character_survives_literal_pdf_escaping(self):
        printable = "".join(chr(v) for v in range(32, 127))
        lines = [printable[i:i + 24] for i in range(0, len(printable), 24)]
        lines += [" ", "    "]  # These are original glyphs, not inferred PDF spacing.
        lines.append(r"""  if (a["key"] != '\\') {  print("<&|>");  }  """)
        self.code("\n".join(lines))
        runs, _ = self.export()
        bodies = [r for r in runs if r["colour"] == BODY]
        self.assertEqual([r["text"] for r in bodies], lines)
        for row in bodies:
            self.assertGreater(fixed_width(row), 0)

    def test_palette_and_saved_colour_overrides_match_canvas_and_pdf(self):
        app = self.runtime()
        widget = self.kernel.create_widget("code-block", overrides={"properties": {"code": "x = 3"}})
        widget_id = widget["widget_id"]
        def assert_colours(body, ink, header, title, accent, gutter, numbers, footer, border, rule):
            app.refresh_all(select_widget_id=widget_id)
            for tag, colour in (("code_background", body), ("code_header", header), ("code_gutter", gutter),
                                ("code_gutter_rule", rule), ("code_body", ink), ("code_title", title),
                                ("code_language", accent), ("code_number", numbers), ("code_footer", footer)):
                with self.subTest(tag=tag, colour=colour):
                    (item,) = app.canvas.find_withtag(tag)
                    self.assertEqual(app.canvas.itemcget(item, "fill").lower(), colour)
            (background,) = app.canvas.find_withtag("code_background")
            self.assertEqual(app.canvas.itemcget(background, "outline").lower(), border)
            runs, _ = self.export()
            colours = {run["text"].strip(): run["colour"] for run in runs}
            for text, expected in (("x = 3", ink), ("Source code", title), ("python", accent),
                                   ("1", numbers), ("1 line(s)", footer)):
                self.assertEqual(colours[text], expected)

        cream, gold, navy = "#fff7e6", "#d8ae52", "#142c4a"
        assert_colours(cream, navy, navy, cream, gold, gold, navy, navy, gold, navy)
        overrides = {"background": "#eeeeee", "text_fill": "#010101", "header_fill": "#444444",
                     "title_fill": "#ffffff", "language_fill": "#cccccc", "gutter_fill": "#bbbbbb",
                     "line_number_fill": "#222222", "footer_fill": "#333333", "border_fill": "#555555",
                     "gutter_rule_fill": "#666666"}
        self.kernel.configure_widgets([widget_id], property_updates=overrides)
        with tempfile.TemporaryDirectory() as directory:
            path = str(Path(directory) / "custom-colours.json")
            self.kernel.save(path)
            self.kernel.load(path)
        assert_colours("#eeeeee", "#010101", "#444444", "#ffffff", "#cccccc",
                       "#bbbbbb", "#222222", "#333333", "#555555", "#666666")

    def test_tabs_blank_rows_line_numbers_and_trailing_spaces(self):
        self.code("HEAD\r\n\t|   one  \r\n\r\n\t|   three  \nEND", tab_size=4, start_line=97, line_height=22)
        runs, _ = self.export()
        bodies = [r for r in runs if r["colour"] == BODY]
        self.assertEqual([r["text"] for r in bodies], ["HEAD", "    |   one  ", "    |   three  ", "END"])
        numbers = [r for r in runs if r["colour"] == GUTTER]
        self.assertEqual([r["text"].strip() for r in numbers], ["97", "98", "99", "100", "101"])
        for row in numbers:
            self.assertGreater(fixed_width(row), 0)
        step = bodies[0]["y"] - bodies[1]["y"]
        self.assertGreater(step, 0)
        self.assertAlmostEqual(bodies[1]["y"] - bodies[2]["y"], 2 * step, delta=0.02)
        self.assertAlmostEqual(bodies[-1]["x"], bodies[1]["x"], delta=0.02)
        self.assertAlmostEqual(bodies[2]["y"], numbers[3]["y"], delta=0.02)

    def test_control_bytes_have_visible_escapes_and_tabs_use_stops(self):
        controls = [n for n in (*range(32), 127) if n not in (9, 10, 13)]
        lines = ["A\tZ", "ABC\tZ", "ABCD\tZ"] + ["byte=" + chr(n) for n in controls]
        # Mix CR-only, CRLF, and LF source line endings.
        source = lines[0] + "\r" + lines[1] + "\r\n" + "\n".join(lines[2:])
        widget = self.code(source, height=850, tab_size=4, show_line_numbers=False)
        runs, _ = self.export()
        self.assertEqual([r["text"] for r in runs if r["colour"] == BODY],
                         ["A   Z", "ABC Z", "ABCD    Z"] + [f"byte=\\x{n:02x}" for n in controls])
        self.assertEqual(widget["properties"]["code"], source)

    def runtime(self):
        try:
            app = APP.WhiteboardApp()
        except tk.TclError as exc:
            self.skipTest(f"Tk display unavailable: {exc}")
        self.addCleanup(app.destroy)
        app.withdraw()
        self.kernel = app.kernel
        return app

    def canvas_rows(self, app, widget):
        app.refresh_all(select_widget_id=widget["widget_id"])
        app.update_idletasks()
        rows = []
        for item in app.canvas.find_withtag(widget["widget_id"]):
            if app.canvas.type(item) != "text" or app.canvas.itemcget(item, "fill").lower() != BODY:
                continue
            text = app.canvas.itemcget(item, "text")
            if text:
                font = tkfont.Font(root=app, font=app.canvas.itemcget(item, "font"))
                self.assertTrue(font.metrics("fixed"), "The runtime code face must also be monospaced")
                x, y = app.canvas.coords(item)[:2]
                rows.append(dict(text=text, x=x - APP.PAGE_PAD, y=y - APP.PAGE_PAD,
                                 baseline=app.canvas.bbox(item)[1] - APP.PAGE_PAD + font.metrics("ascent"),
                                 width=font.measure("M" * 10) / 10))
        return rows

    def test_wrapped_rows_use_the_same_columns_colour_and_spacing_as_tk(self):
        app = self.runtime()
        self.kernel.configure_pages(None, {"dpi": 144})
        source = "    if x < y:  print(r'(\\\\)  |[A]><')\n\t|I...W...|" * 2
        widget = self.code(source, width=248, height=340, wrap=True, tab_size=4, line_height=21)
        runtime = self.canvas_rows(app, widget)
        self.assertGreater(len(runtime), len(source.splitlines()), "This fixture must actually wrap")
        runs, (width_pt, height_pt) = self.export()
        pdf = [r for r in runs if r["colour"] == BODY]
        self.assertEqual([r["text"] for r in pdf], [r["text"] for r in runtime])
        self.assertEqual([r["text"].strip() for r in runs if r["colour"] == GUTTER and r["text"].strip()],
                         [str(i + 1) for i in range(len(source.splitlines()))])
        page = self.kernel.current_page()
        sx, sy = width_pt / page["width_px"], height_pt / page["height_px"]
        for tkrow, prow in zip(runtime, pdf):
            self.assertAlmostEqual(prow["x"], tkrow["x"] * sx, delta=1.5 * sx)
            self.assertAlmostEqual(prow["y"], height_pt - tkrow["baseline"] * sy, delta=1.5 * sy)
            self.assertAlmostEqual(pdf[0]["y"] - prow["y"], (tkrow["y"] - runtime[0]["y"]) * sy, delta=sy)
            cell_width = fixed_width(prow) / 1000 * prow["size"] * prow["hscale"]
            self.assertAlmostEqual(cell_width, tkrow["width"] * sx, delta=0.45 * sx)

    def test_unwrapped_long_line_clips_to_same_visible_prefix(self):
        app = self.runtime()
        long_line = "if  (a[i] == '('):    " * 12
        widget = self.code(long_line + "\nnext", width=196, height=220, wrap=False)
        runtime = self.canvas_rows(app, widget)
        runs, _ = self.export()
        visible = [r["text"] for r in runs if r["colour"] == BODY]
        self.assertEqual(visible, [r["text"] for r in runtime])
        self.assertEqual(len(visible), 2)
        self.assertEqual(visible[1], "next")
        self.assertTrue(long_line.startswith(visible[0]))
        self.assertLess(len(visible[0]), len(long_line))

    def test_code_text_state_does_not_change_the_following_ordinary_widget(self):
        widget = self.code("M...IIII....W", font_size=21)
        self.kernel.create_widget("text", x=18, y=420, overrides={"properties": {
            "text": "Ordinary widget", "font_size": 18, "fill": "#446611",
        }})

        def ordinary_run():
            runs, _ = self.export()
            run, = [r for r in runs if r["text"] == "Ordinary widget"]
            return (run["hscale"], run["font"]["/BaseFont"], run["size"], run["colour"], run["x"], run["y"])

        after_code = ordinary_run()
        self.kernel.delete_widget(widget["widget_id"])
        self.assertEqual(after_code, ordinary_run())

    def test_custom_program_draw_text_keeps_styled_monospace_source(self):
        app = self.runtime()
        source = r'''   path = "C:\\src\\widget.py"   # | <&> (^[])  '''
        program = """def draw(api, widget, page, session):
    api.draw_text(14, 24, widget["properties"]["code"], font_size=14,
                  font_family="Consolas", width=560, bold=True, italic=True,
                  fill="#13579b", tags="custom_source")
"""
        widget = self.kernel.create_widget("code-block", overrides={"program": program, "properties": {"code": source}})
        runtime = self.canvas_rows(app, widget)
        self.assertEqual([row["text"] for row in runtime], [source])
        item, = app.canvas.find_withtag("custom_source")
        actual = tkfont.Font(root=app, font=app.canvas.itemcget(item, "font")).actual()
        self.assertEqual((actual["weight"], actual["slant"]), ("bold", "italic"))
        runs, _ = self.export()
        row, = [r for r in runs if r["colour"] == BODY]
        self.assertEqual(row["text"], source)
        self.assertGreater(fixed_width(row), 0)
        name = str(row["font"]["/BaseFont"]).lower()
        self.assertIn("bold", name)
        self.assertTrue("italic" in name or "oblique" in name, name)


class CodeSessionMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        legacy_spec = importlib.util.spec_from_file_location(
            "pdf_matrix_v2_legacy_fixture", Path(__file__).with_name("pdf-widget-matrix-v2.py"))
        legacy = importlib.util.module_from_spec(legacy_spec)
        sys.modules[legacy_spec.name] = legacy
        legacy_spec.loader.exec_module(legacy)
        cls.legacy = legacy

    def test_legacy_v3_sessions_only_recolour_new_widgets_from_an_unedited_builtin_template(self):
        for customized in (False, True):
            with self.subTest(customized=customized), tempfile.TemporaryDirectory() as directory:
                old = self.legacy.WhiteboardKernel()
                template = old.get_template("code-block")
                # The first v3 used v2's palette but v3's shared rendering program.
                template["program"] = APP.CODE_BLOCK_WIDGET_PROGRAM
                if customized:
                    template["properties"]["font_size"] = 18
                old.upsert_template(template, source="builtin")
                placed = old.create_widget("code-block", overrides={"properties": {"text_fill": "#284b36"}})
                path = str(Path(directory) / "first-v3.json")
                old.save(path)
                new = APP.WhiteboardKernel()
                new.load(path)
                loaded = new.get_widget(placed["widget_id"])["properties"]
                for key, value in placed["properties"].items():
                    self.assertEqual(loaded[key], value)
                fresh = new.create_widget("code-block")["properties"]
                if customized:
                    self.assertEqual(fresh, template["properties"])
                else:
                    self.assertEqual(fresh["background"], "#fff7e6")
                    self.assertEqual(fresh["text_fill"], "#142c4a")
                    self.assertEqual(fresh["gutter_fill"], "#d8ae52")
                    for key in APP.CODE_BLOCK_STYLE_DEFAULTS:
                        self.assertEqual(new.get_template("code-block")["properties_schema"][key]["default"], fresh[key])

    def test_real_v2_sessions_upgrade_only_the_unedited_stock_program(self):
        stock_v3 = APP.WhiteboardKernel().get_template("code-block")["program"]
        for customized_template in (False, True):
            with self.subTest(customized_template=customized_template), tempfile.TemporaryDirectory() as d:
                old = self.legacy.WhiteboardKernel()
                template = old.get_template("code-block")
                stock_v2 = template["program"]
                custom = stock_v2 + "\n# Local formatting change; preserve this exact program.\n"
                if customized_template:
                    old.upsert_template({**template, "program": custom}, source="session")
                standard = old.create_widget("code-block", overrides={"properties": {"code": "if a <= b:\n\tpass"}})
                edited = old.create_widget("code-block", overrides={"program": custom})
                v2_file, v3_file = Path(d) / "old.json", Path(d) / "resaved.json"
                old.save(str(v2_file))
                new = APP.WhiteboardKernel()
                new.load(str(v2_file))
                self.assertNotEqual(stock_v2, stock_v3)
                for iteration in range(2):
                    self.assertEqual(new.get_template("code-block")["program"], custom if customized_template else stock_v3)
                    self.assertEqual(new.get_widget(standard["widget_id"])["program"], custom if customized_template else stock_v3)
                    self.assertEqual(new.get_widget(edited["widget_id"])["program"], custom)
                    self.assertEqual(new.get_widget(standard["widget_id"])["properties"]["code"], "if a <= b:\n\tpass")
                    if iteration == 0:
                        new.save(str(v3_file))
                        new = APP.WhiteboardKernel()
                        new.load(str(v3_file))


if __name__ == "__main__":
    unittest.main()
