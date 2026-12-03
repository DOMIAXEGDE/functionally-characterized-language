// Exact stock v2 template used by the Matrix v3 code-block migration.
// Source and template signature match upgrade_stock_code_program and load_session_records.
export const LEGACY_CODE = {
  "kind": "code-block",
  "name": "Code Block with Line Numbers",
  "width": 600,
  "height": 360,
  "properties": {
    "title": "Source code",
    "language": "python",
    "code": "def theorem_step(x):\n    return abs(x) >= 0",
    "start_line": 1,
    "show_line_numbers": true,
    "font_size": 11,
    "line_height": 16,
    "tab_size": 4,
    "background": "#ffffff",
    "gutter_fill": "#f4f4f4",
    "border_fill": "#111111",
    "text_fill": "#111111",
    "line_number_fill": "#777777",
    "wrap": false,
    "metadata": {},
    "semantic_role": "source-code"
  },
  "properties_schema": {
    "title": {
      "type": "string",
      "default": "Source code",
      "description": "",
      "schema_version": 1
    },
    "language": {
      "type": "string",
      "default": "python",
      "description": "",
      "schema_version": 1
    },
    "code": {
      "type": "string",
      "default": "def theorem_step(x):\n    return abs(x) >= 0",
      "description": "",
      "schema_version": 1
    },
    "start_line": {
      "type": "integer",
      "default": 1,
      "description": "",
      "schema_version": 1
    },
    "show_line_numbers": {
      "type": "boolean",
      "default": true,
      "description": "",
      "schema_version": 1
    },
    "font_size": {
      "type": "integer",
      "default": 11,
      "description": "",
      "schema_version": 1
    },
    "line_height": {
      "type": "integer",
      "default": 16,
      "description": "",
      "schema_version": 1
    },
    "tab_size": {
      "type": "integer",
      "default": 4,
      "description": "",
      "schema_version": 1
    },
    "background": {
      "type": "string",
      "default": "#ffffff",
      "description": "",
      "schema_version": 1
    },
    "gutter_fill": {
      "type": "string",
      "default": "#f4f4f4",
      "description": "",
      "schema_version": 1
    },
    "border_fill": {
      "type": "string",
      "default": "#111111",
      "description": "",
      "schema_version": 1
    },
    "text_fill": {
      "type": "string",
      "default": "#111111",
      "description": "",
      "schema_version": 1
    },
    "line_number_fill": {
      "type": "string",
      "default": "#777777",
      "description": "",
      "schema_version": 1
    },
    "wrap": {
      "type": "boolean",
      "default": false,
      "description": "",
      "schema_version": 1
    },
    "metadata": {
      "type": "object",
      "default": {},
      "description": "",
      "schema_version": 1
    },
    "semantic_role": {
      "type": "string",
      "default": "source-code",
      "description": "",
      "schema_version": 1
    }
  },
  "program": "def _props(widget):\n    p = widget.setdefault(\"properties\", {})\n    p.setdefault(\"title\", \"Source code\")\n    p.setdefault(\"language\", \"text\")\n    p.setdefault(\"code\", \"\")\n    p.setdefault(\"start_line\", 1)\n    p.setdefault(\"show_line_numbers\", True)\n    p.setdefault(\"font_size\", 11)\n    p.setdefault(\"line_height\", 16)\n    p.setdefault(\"tab_size\", 4)\n    p.setdefault(\"background\", \"#ffffff\")\n    p.setdefault(\"gutter_fill\", \"#f4f4f4\")\n    p.setdefault(\"border_fill\", \"#111111\")\n    p.setdefault(\"text_fill\", \"#111111\")\n    p.setdefault(\"line_number_fill\", \"#777777\")\n    p.setdefault(\"wrap\", False)\n    p.setdefault(\"metadata\", {})\n    return p\n\n\ndef _visible_lines(code, width_chars, wrap):\n    raw_lines = str(code or \"\").splitlines() or [\"\"]\n    if not wrap:\n        return raw_lines\n    output = []\n    width_chars = max(8, int(width_chars))\n    for line in raw_lines:\n        expanded = line\n        while len(expanded) > width_chars:\n            output.append(expanded[:width_chars])\n            expanded = \"    \" + expanded[width_chars:]\n        output.append(expanded)\n    return output\n\n\ndef draw(api, widget, page, session):\n    p = _props(widget)\n    w = int(widget.get(\"width\", 600))\n    h = int(widget.get(\"height\", 360))\n    font_size = int(p.get(\"font_size\", 11))\n    line_height = max(font_size + 3, int(p.get(\"line_height\", 16)))\n    title_h = 34\n    footer_h = 18\n    show_numbers = bool(p.get(\"show_line_numbers\", True))\n    start_line = int(p.get(\"start_line\", 1))\n    tab_size = max(1, int(p.get(\"tab_size\", 4)))\n    code = str(p.get(\"code\", \"\")).replace(\"\t\", \" \" * tab_size)\n    gutter_w = 58 if show_numbers else 10\n    api.draw_rectangle(0, 0, w, h, outline=p.get(\"border_fill\", \"#111111\"), fill=p.get(\"background\", \"#ffffff\"), width=2)\n    api.draw_rectangle(0, 0, w, title_h, outline=p.get(\"border_fill\", \"#111111\"), fill=\"#f4f4f4\", width=1)\n    api.draw_text(10, 9, p.get(\"title\", \"Source code\"), font_size=13, bold=True, width=w - 20)\n    api.draw_text(w - 110, 10, str(p.get(\"language\", \"text\")), font_size=9, fill=\"#555555\")\n    body_top = title_h\n    body_bottom = h - footer_h\n    if show_numbers:\n        api.draw_rectangle(0, body_top, gutter_w, body_bottom, outline=\"\", fill=p.get(\"gutter_fill\", \"#f4f4f4\"), width=0)\n        api.draw_line(gutter_w, body_top, gutter_w, body_bottom, fill=\"#dddddd\", width=1)\n    approx_chars = max(12, int((w - gutter_w - 14) / max(6, font_size * 0.58)))\n    lines = _visible_lines(code, approx_chars, bool(p.get(\"wrap\", False)))\n    max_lines = max(1, int((body_bottom - body_top - 8) / line_height))\n    y = body_top + 7\n    for index, line in enumerate(lines[:max_lines]):\n        number = start_line + index\n        if show_numbers:\n            api.draw_text(6, y, str(number).rjust(4), font_size=font_size, fill=p.get(\"line_number_fill\", \"#777777\"), font_family=\"Consolas\")\n        api.draw_text(gutter_w + 8, y, line, font_size=font_size, fill=p.get(\"text_fill\", \"#111111\"), font_family=\"Consolas\", width=w - gutter_w - 14)\n        y += line_height\n    hidden = max(0, len(lines) - max_lines)\n    footer = f\"{len(str(code).splitlines() or [''])} line(s)\"\n    if hidden:\n        footer += f\" · {hidden} hidden below widget height\"\n    api.draw_text(10, h - 15, footer, font_size=8, fill=\"#777777\", width=w - 20)\n\n\ndef action(api, widget, page, session):\n    p = _props(widget)\n    code = str(p.get(\"code\", \"\"))\n    p[\"metadata\"] = {\n        \"language\": p.get(\"language\", \"text\"),\n        \"line_count\": len(code.splitlines() or [\"\"]),\n        \"character_count\": len(code),\n        \"updated_at\": datetime.datetime.now().replace(microsecond=0).isoformat(),\n    }\n    api.log(f\"Code block indexed {p['metadata']['line_count']} line(s).\")\n",
  "description": "JSON-persistent code block widget with line numbering and code metadata.",
  "source": {
    "kind": "builtin",
    "label": "builtin"
  },
  "template_version": 1,
  "schema_version": 1
};
