// Generated from PDF Widget Matrix v3 by book-compiler.py --catalog.
export const TEMPLATES = {
  "3Dplot": {
    "kind": "3Dplot",
    "name": "3D Plot Layer / Superimpose",
    "width": 640,
    "height": 460,
    "properties": {
      "title": "Layered 3D mathematical plot",
      "projection": {
        "azimuth_deg": 45,
        "elevation_deg": 28,
        "scale": 1.0
      },
      "bounds": {
        "xmin": -3.14159,
        "xmax": 3.14159,
        "ymin": -3.14159,
        "ymax": 3.14159,
        "zmin": -2.0,
        "zmax": 2.0
      },
      "show_axes": true,
      "show_box": true,
      "show_grid_floor": true,
      "superimpose": true,
      "layer_strategy": "sort_by_layer",
      "structures": [
        {
          "id": "surface_1",
          "type": "surface",
          "enabled": true,
          "layer": 0,
          "label": "z = sin(x) cos(y)",
          "z": "math.sin(x) * math.cos(y)",
          "xmin": -3.14159,
          "xmax": 3.14159,
          "ymin": -3.14159,
          "ymax": 3.14159,
          "x_samples": 24,
          "y_samples": 24,
          "style": {
            "stroke": "#111111",
            "width": 1
          }
        },
        {
          "id": "helix",
          "type": "parametric_curve",
          "enabled": true,
          "layer": 1,
          "label": "helix",
          "x": "math.cos(t)",
          "y": "math.sin(t)",
          "z": "t / 3",
          "tmin": -6.28318,
          "tmax": 6.28318,
          "samples": 220,
          "style": {
            "stroke": "#0b63ce",
            "width": 2
          }
        },
        {
          "id": "sample_points",
          "type": "point_cloud",
          "enabled": true,
          "layer": 2,
          "label": "sample points",
          "points": [
            [
              -2,
              -2,
              0
            ],
            [
              0,
              0,
              1
            ],
            [
              2,
              1,
              -0.5
            ],
            [
              1.5,
              -1.2,
              1.2
            ]
          ],
          "style": {
            "stroke": "#333333",
            "fill": "#ffffff",
            "radius": 3
          }
        }
      ],
      "render_stats": {},
      "semantic_role": "figure"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Layered 3D mathematical plot",
        "description": "",
        "schema_version": 1
      },
      "projection": {
        "type": "object",
        "default": {
          "azimuth_deg": 45,
          "elevation_deg": 28,
          "scale": 1.0
        },
        "description": "",
        "schema_version": 1
      },
      "bounds": {
        "type": "object",
        "default": {
          "xmin": -3.14159,
          "xmax": 3.14159,
          "ymin": -3.14159,
          "ymax": 3.14159,
          "zmin": -2.0,
          "zmax": 2.0
        },
        "description": "",
        "schema_version": 1
      },
      "show_axes": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "show_box": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "show_grid_floor": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "superimpose": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "layer_strategy": {
        "type": "string",
        "default": "sort_by_layer",
        "description": "",
        "schema_version": 1
      },
      "structures": {
        "type": "array",
        "default": [
          {
            "id": "surface_1",
            "type": "surface",
            "enabled": true,
            "layer": 0,
            "label": "z = sin(x) cos(y)",
            "z": "math.sin(x) * math.cos(y)",
            "xmin": -3.14159,
            "xmax": 3.14159,
            "ymin": -3.14159,
            "ymax": 3.14159,
            "x_samples": 24,
            "y_samples": 24,
            "style": {
              "stroke": "#111111",
              "width": 1
            }
          },
          {
            "id": "helix",
            "type": "parametric_curve",
            "enabled": true,
            "layer": 1,
            "label": "helix",
            "x": "math.cos(t)",
            "y": "math.sin(t)",
            "z": "t / 3",
            "tmin": -6.28318,
            "tmax": 6.28318,
            "samples": 220,
            "style": {
              "stroke": "#0b63ce",
              "width": 2
            }
          },
          {
            "id": "sample_points",
            "type": "point_cloud",
            "enabled": true,
            "layer": 2,
            "label": "sample points",
            "points": [
              [
                -2,
                -2,
                0
              ],
              [
                0,
                0,
                1
              ],
              [
                2,
                1,
                -0.5
              ],
              [
                1.5,
                -1.2,
                1.2
              ]
            ],
            "style": {
              "stroke": "#333333",
              "fill": "#ffffff",
              "radius": 3
            }
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "render_stats": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "figure",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _float(value, default=0.0):\n    try:\n        return float(value)\n    except Exception:\n        return float(default)\n\n\ndef _int(value, default=0):\n    try:\n        return int(value)\n    except Exception:\n        return int(default)\n\n\ndef _safe_eval(expression, local):\n    safe_globals = {\n        \"__builtins__\": {},\n        \"math\": math,\n        \"abs\": abs,\n        \"min\": min,\n        \"max\": max,\n        \"pow\": pow,\n        \"round\": round,\n    }\n    return float(eval(str(expression), safe_globals, local))\n\n\ndef _props(widget):\n    p = widget.setdefault(\"properties\", {})\n    p.setdefault(\"title\", \"Layered 3D mathematical plot\")\n    p.setdefault(\"projection\", {\"azimuth_deg\": 45, \"elevation_deg\": 28, \"scale\": 1.0})\n    p.setdefault(\"bounds\", {\"xmin\": -1, \"xmax\": 1, \"ymin\": -1, \"ymax\": 1, \"zmin\": -1, \"zmax\": 1})\n    p.setdefault(\"structures\", [])\n    p.setdefault(\"superimpose\", True)\n    p.setdefault(\"layer_strategy\", \"sort_by_layer\")\n    p.setdefault(\"show_axes\", True)\n    p.setdefault(\"show_box\", True)\n    p.setdefault(\"show_grid_floor\", True)\n    p.setdefault(\"render_stats\", {})\n    return p\n\n\ndef _bounds(p):\n    b = p.get(\"bounds\", {}) if isinstance(p.get(\"bounds\", {}), dict) else {}\n    xmin = _float(b.get(\"xmin\", -1), -1)\n    xmax = _float(b.get(\"xmax\", 1), 1)\n    ymin = _float(b.get(\"ymin\", -1), -1)\n    ymax = _float(b.get(\"ymax\", 1), 1)\n    zmin = _float(b.get(\"zmin\", -1), -1)\n    zmax = _float(b.get(\"zmax\", 1), 1)\n    if xmax == xmin:\n        xmax = xmin + 1\n    if ymax == ymin:\n        ymax = ymin + 1\n    if zmax == zmin:\n        zmax = zmin + 1\n    return xmin, xmax, ymin, ymax, zmin, zmax\n\n\ndef _projector(widget, p):\n    w = int(widget.get(\"width\", 640))\n    h = int(widget.get(\"height\", 460))\n    xmin, xmax, ymin, ymax, zmin, zmax = _bounds(p)\n    cx0 = (xmin + xmax) / 2\n    cy0 = (ymin + ymax) / 2\n    cz0 = (zmin + zmax) / 2\n    span = max(abs(xmax - xmin), abs(ymax - ymin), abs(zmax - zmin), 1e-9)\n    proj = p.get(\"projection\", {}) if isinstance(p.get(\"projection\", {}), dict) else {}\n    az = math.radians(_float(proj.get(\"azimuth_deg\", 45), 45))\n    el = math.radians(_float(proj.get(\"elevation_deg\", 28), 28))\n    scale = min(max(60, w - 90), max(60, h - 105)) * _float(proj.get(\"scale\", 1.0), 1.0)\n    center_x = w / 2\n    center_y = h / 2 + 20\n\n    def project(x, y, z):\n        nx = (float(x) - cx0) / span\n        ny = (float(y) - cy0) / span\n        nz = (float(z) - cz0) / span\n        rx = nx * math.cos(az) - ny * math.sin(az)\n        ry = nx * math.sin(az) + ny * math.cos(az)\n        rz = nz\n        ry2 = ry * math.cos(el) - rz * math.sin(el)\n        rz2 = ry * math.sin(el) + rz * math.cos(el)\n        return center_x + rx * scale, center_y - ry2 * scale, rz2\n\n    return project\n\n\ndef _draw_header(api, widget, p):\n    w = int(widget.get(\"width\", 640))\n    h = int(widget.get(\"height\", 460))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_rectangle(0, 0, w, 38, outline=\"#111111\", fill=\"#f4f4f4\", width=1)\n    api.draw_text(12, 10, p.get(\"title\", \"3D plot\"), font_size=14, bold=True, width=w - 24)\n    state = \"superimposed\" if p.get(\"superimpose\", True) else \"layered\"\n    api.draw_text(12, h - 22, f\"3Dplot · {state} · structures: {len(p.get('structures', []))}\", font_size=8, fill=\"#666666\", width=w - 24)\n\n\ndef _draw_frame(api, widget, p, project):\n    xmin, xmax, ymin, ymax, zmin, zmax = _bounds(p)\n    corners = {\n        \"000\": (xmin, ymin, zmin), \"100\": (xmax, ymin, zmin), \"010\": (xmin, ymax, zmin), \"110\": (xmax, ymax, zmin),\n        \"001\": (xmin, ymin, zmax), \"101\": (xmax, ymin, zmax), \"011\": (xmin, ymax, zmax), \"111\": (xmax, ymax, zmax),\n    }\n    if p.get(\"show_grid_floor\", True):\n        steps = 6\n        for i in range(steps + 1):\n            x = xmin + (xmax - xmin) * i / steps\n            a = project(x, ymin, zmin)\n            b = project(x, ymax, zmin)\n            api.draw_line(a[0], a[1], b[0], b[1], fill=\"#e3e3e3\", width=1)\n            y = ymin + (ymax - ymin) * i / steps\n            a = project(xmin, y, zmin)\n            b = project(xmax, y, zmin)\n            api.draw_line(a[0], a[1], b[0], b[1], fill=\"#e3e3e3\", width=1)\n    if p.get(\"show_box\", True):\n        for a, b in [(\"000\", \"100\"), (\"000\", \"010\"), (\"100\", \"110\"), (\"010\", \"110\"), (\"001\", \"101\"), (\"001\", \"011\"), (\"101\", \"111\"), (\"011\", \"111\"), (\"000\", \"001\"), (\"100\", \"101\"), (\"010\", \"011\"), (\"110\", \"111\")]:\n            pa = project(*corners[a])\n            pb = project(*corners[b])\n            api.draw_line(pa[0], pa[1], pb[0], pb[1], fill=\"#cccccc\", width=1)\n    if p.get(\"show_axes\", True):\n        y0 = 0 if ymin <= 0 <= ymax else (ymin + ymax) / 2\n        z0 = 0 if zmin <= 0 <= zmax else (zmin + zmax) / 2\n        x0 = 0 if xmin <= 0 <= xmax else (xmin + xmax) / 2\n        axes = [((xmin, y0, z0), (xmax, y0, z0), \"x\"), ((x0, ymin, z0), (x0, ymax, z0), \"y\"), ((x0, y0, zmin), (x0, y0, zmax), \"z\")]\n        for start, end, label in axes:\n            a = project(*start)\n            b = project(*end)\n            api.draw_line(a[0], a[1], b[0], b[1], fill=\"#777777\", width=1, arrow=\"last\")\n            api.draw_text(b[0] + 4, b[1] + 4, label, font_size=10, fill=\"#555555\")\n\n\ndef _draw_surface(api, structure, project):\n    xmin = _float(structure.get(\"xmin\", -1), -1)\n    xmax = _float(structure.get(\"xmax\", 1), 1)\n    ymin = _float(structure.get(\"ymin\", -1), -1)\n    ymax = _float(structure.get(\"ymax\", 1), 1)\n    xs = max(2, min(80, _int(structure.get(\"x_samples\", 18), 18)))\n    ys = max(2, min(80, _int(structure.get(\"y_samples\", 18), 18)))\n    expr = structure.get(\"z\", \"0\")\n    style = structure.get(\"style\", {}) if isinstance(structure.get(\"style\", {}), dict) else {}\n    stroke = style.get(\"stroke\", \"#111111\")\n    width = _int(style.get(\"width\", 1), 1)\n    points = []\n    for i in range(xs):\n        row = []\n        x = xmin + (xmax - xmin) * i / (xs - 1)\n        for j in range(ys):\n            y = ymin + (ymax - ymin) * j / (ys - 1)\n            try:\n                z = _safe_eval(expr, {\"x\": x, \"y\": y})\n                if math.isfinite(z):\n                    row.append(project(x, y, z))\n                else:\n                    row.append(None)\n            except Exception:\n                row.append(None)\n        points.append(row)\n    for row in points:\n        segment = []\n        for item in row:\n            if item is None:\n                if len(segment) > 1:\n                    api.draw_polyline([(a[0], a[1]) for a in segment], fill=stroke, width=width)\n                segment = []\n            else:\n                segment.append(item)\n        if len(segment) > 1:\n            api.draw_polyline([(a[0], a[1]) for a in segment], fill=stroke, width=width)\n    for j in range(ys):\n        segment = []\n        for i in range(xs):\n            item = points[i][j]\n            if item is None:\n                if len(segment) > 1:\n                    api.draw_polyline([(a[0], a[1]) for a in segment], fill=stroke, width=width)\n                segment = []\n            else:\n                segment.append(item)\n        if len(segment) > 1:\n            api.draw_polyline([(a[0], a[1]) for a in segment], fill=stroke, width=width)\n    return xs * ys\n\n\ndef _draw_curve(api, structure, project):\n    tmin = _float(structure.get(\"tmin\", 0), 0)\n    tmax = _float(structure.get(\"tmax\", 1), 1)\n    samples = max(2, min(5000, _int(structure.get(\"samples\", 200), 200)))\n    ex = structure.get(\"x\", \"t\")\n    ey = structure.get(\"y\", \"0\")\n    ez = structure.get(\"z\", \"0\")\n    style = structure.get(\"style\", {}) if isinstance(structure.get(\"style\", {}), dict) else {}\n    stroke = style.get(\"stroke\", \"#111111\")\n    width = _int(style.get(\"width\", 2), 2)\n    segment = []\n    count = 0\n    for i in range(samples):\n        t = tmin + (tmax - tmin) * i / (samples - 1)\n        try:\n            x = _safe_eval(ex, {\"t\": t})\n            y = _safe_eval(ey, {\"t\": t})\n            z = _safe_eval(ez, {\"t\": t})\n            if not (math.isfinite(x) and math.isfinite(y) and math.isfinite(z)):\n                raise ValueError(\"non-finite point\")\n            px, py, depth = project(x, y, z)\n            segment.append((px, py))\n            count += 1\n        except Exception:\n            if len(segment) > 1:\n                api.draw_polyline(segment, fill=stroke, width=width, smooth=True)\n            segment = []\n    if len(segment) > 1:\n        api.draw_polyline(segment, fill=stroke, width=width, smooth=True)\n    return count\n\n\ndef _draw_points(api, structure, project):\n    points = structure.get(\"points\", [])\n    style = structure.get(\"style\", {}) if isinstance(structure.get(\"style\", {}), dict) else {}\n    stroke = style.get(\"stroke\", \"#111111\")\n    fill = style.get(\"fill\", \"#ffffff\")\n    radius = max(1, _int(style.get(\"radius\", 3), 3))\n    count = 0\n    for p in points:\n        try:\n            x, y, z = p[0], p[1], p[2]\n            px, py, depth = project(x, y, z)\n            api.draw_oval(px - radius, py - radius, px + radius, py + radius, outline=stroke, fill=fill, width=1)\n            count += 1\n        except Exception:\n            continue\n    return count\n\n\ndef _draw_vector_field(api, structure, project):\n    xmin = _float(structure.get(\"xmin\", -1), -1)\n    xmax = _float(structure.get(\"xmax\", 1), 1)\n    ymin = _float(structure.get(\"ymin\", -1), -1)\n    ymax = _float(structure.get(\"ymax\", 1), 1)\n    zmin = _float(structure.get(\"zmin\", 0), 0)\n    zmax = _float(structure.get(\"zmax\", 0), 0)\n    xs = max(1, min(12, _int(structure.get(\"x_samples\", 4), 4)))\n    ys = max(1, min(12, _int(structure.get(\"y_samples\", 4), 4)))\n    zs = max(1, min(8, _int(structure.get(\"z_samples\", 1), 1)))\n    ex = structure.get(\"u\", \"0\")\n    ey = structure.get(\"v\", \"0\")\n    ez = structure.get(\"w\", \"0\")\n    vector_scale = _float(structure.get(\"vector_scale\", 0.25), 0.25)\n    style = structure.get(\"style\", {}) if isinstance(structure.get(\"style\", {}), dict) else {}\n    stroke = style.get(\"stroke\", \"#444444\")\n    width = _int(style.get(\"width\", 1), 1)\n    count = 0\n    for i in range(xs):\n        x = xmin + (xmax - xmin) * (i / max(1, xs - 1))\n        for j in range(ys):\n            y = ymin + (ymax - ymin) * (j / max(1, ys - 1))\n            for k in range(zs):\n                z = zmin + (zmax - zmin) * (k / max(1, zs - 1))\n                try:\n                    u = _safe_eval(ex, {\"x\": x, \"y\": y, \"z\": z})\n                    v = _safe_eval(ey, {\"x\": x, \"y\": y, \"z\": z})\n                    q = _safe_eval(ez, {\"x\": x, \"y\": y, \"z\": z})\n                    a = project(x, y, z)\n                    b = project(x + u * vector_scale, y + v * vector_scale, z + q * vector_scale)\n                    api.draw_line(a[0], a[1], b[0], b[1], fill=stroke, width=width, arrow=\"last\")\n                    count += 1\n                except Exception:\n                    continue\n    return count\n\n\ndef draw(api, widget, page, session):\n    p = _props(widget)\n    _draw_header(api, widget, p)\n    project = _projector(widget, p)\n    _draw_frame(api, widget, p, project)\n    structures = list(p.get(\"structures\", []))\n    if p.get(\"layer_strategy\", \"sort_by_layer\") == \"sort_by_layer\":\n        structures.sort(key=lambda item: (int(item.get(\"layer\", 0)), str(item.get(\"id\", \"\"))))\n    stats = {\"drawn_structures\": 0, \"sampled_items\": 0, \"types\": {}}\n    legend_y = 44\n    for structure in structures:\n        if not isinstance(structure, dict) or not structure.get(\"enabled\", True):\n            continue\n        stype = str(structure.get(\"type\", \"surface\")).lower()\n        count = 0\n        if stype == \"surface\":\n            count = _draw_surface(api, structure, project)\n        elif stype in {\"parametric_curve\", \"curve\"}:\n            count = _draw_curve(api, structure, project)\n        elif stype in {\"point_cloud\", \"points\"}:\n            count = _draw_points(api, structure, project)\n        elif stype == \"vector_field\":\n            count = _draw_vector_field(api, structure, project)\n        else:\n            continue\n        stats[\"drawn_structures\"] += 1\n        stats[\"sampled_items\"] += count\n        stats[\"types\"][stype] = stats[\"types\"].get(stype, 0) + 1\n        label = structure.get(\"label\") or structure.get(\"id\") or stype\n        layer = structure.get(\"layer\", 0)\n        api.draw_text(12, legend_y, f\"L{layer} · {label}\", font_size=8, fill=\"#555555\", width=int(widget.get(\"width\", 640)) - 24)\n        legend_y += 12\n    p[\"render_stats\"] = stats\n\n\ndef action(api, widget, page, session):\n    p = _props(widget)\n    structures = [s for s in p.get(\"structures\", []) if isinstance(s, dict)]\n    report = []\n    for structure in structures:\n        stype = str(structure.get(\"type\", \"surface\")).lower()\n        report.append({\n            \"id\": structure.get(\"id\", \"unnamed\"),\n            \"type\": stype,\n            \"enabled\": bool(structure.get(\"enabled\", True)),\n            \"layer\": int(structure.get(\"layer\", 0)),\n        })\n    p[\"validation_report\"] = report\n    p[\"render_stats\"] = {\n        \"structure_count\": len(structures),\n        \"enabled_count\": sum(1 for s in structures if s.get(\"enabled\", True)),\n        \"layers\": sorted({int(s.get(\"layer\", 0)) for s in structures}),\n        \"updated_at\": datetime.datetime.now().replace(microsecond=0).isoformat(),\n    }\n    api.log(f\"3Dplot validated {p['render_stats']['enabled_count']} enabled structure(s) across {len(p['render_stats']['layers'])} layer(s).\")\n",
    "description": "Layered and superimposed 3D surface, curve, point-cloud, and vector-field plot widget using the shared drawing API.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "applied_model_simulation": {
    "kind": "applied_model_simulation",
    "name": "Applied Mathematics Model and Simulation",
    "width": 600,
    "height": 380,
    "properties": {
      "title": "Discrete logistic model",
      "model_type": "discrete",
      "variables": [
        "x"
      ],
      "parameters": {
        "r": 3.2
      },
      "initial_conditions": {
        "x": 0.2
      },
      "update_rules": {
        "x": "r*x*(1-x)"
      },
      "equations": {},
      "steps": 80,
      "dt": 0.1,
      "solver": "explicit_euler",
      "outputs": [],
      "plot_variable": "x",
      "experiment_notes": "Run the widget action to simulate.",
      "semantic_role": "computation"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Discrete logistic model",
        "description": "",
        "schema_version": 1
      },
      "model_type": {
        "type": "string",
        "default": "discrete",
        "description": "",
        "schema_version": 1
      },
      "variables": {
        "type": "array",
        "default": [
          "x"
        ],
        "description": "",
        "schema_version": 1
      },
      "parameters": {
        "type": "object",
        "default": {
          "r": 3.2
        },
        "description": "",
        "schema_version": 1
      },
      "initial_conditions": {
        "type": "object",
        "default": {
          "x": 0.2
        },
        "description": "",
        "schema_version": 1
      },
      "update_rules": {
        "type": "object",
        "default": {
          "x": "r*x*(1-x)"
        },
        "description": "",
        "schema_version": 1
      },
      "equations": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "steps": {
        "type": "integer",
        "default": 80,
        "description": "",
        "schema_version": 1
      },
      "dt": {
        "type": "number",
        "default": 0.1,
        "description": "",
        "schema_version": 1
      },
      "solver": {
        "type": "string",
        "default": "explicit_euler",
        "description": "",
        "schema_version": 1
      },
      "outputs": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "plot_variable": {
        "type": "string",
        "default": "x",
        "description": "",
        "schema_version": 1
      },
      "experiment_notes": {
        "type": "string",
        "default": "Run the widget action to simulate.",
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "computation",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _safe_env(parameters, state, t, step):\n    env = {\"math\": math, \"abs\": abs, \"min\": min, \"max\": max, \"pow\": pow, \"round\": round, \"t\": t, \"step\": step}\n    env.update(parameters)\n    env.update(state)\n    return env\n\n\ndef draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    w = int(widget.get(\"width\", 600))\n    h = int(widget.get(\"height\", 380))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(10, 8, props.get(\"title\", \"Applied model and simulation\"), font_size=14, bold=True)\n    api.draw_text(10, 30, f\"type: {props.get('model_type', 'discrete')}   solver: {props.get('solver', 'explicit_euler')}\", font_size=9, fill=\"#555555\")\n    outputs = props.get(\"outputs\", []) if isinstance(props.get(\"outputs\", []), list) else []\n    plot_var = props.get(\"plot_variable\", (props.get(\"variables\") or [\"x\"])[0])\n    plot_x, plot_y, plot_w, plot_h = 54, 70, w - 80, h - 125\n    api.draw_rectangle(plot_x, plot_y, plot_x + plot_w, plot_y + plot_h, outline=\"#dddddd\", fill=\"#fbfbfb\", width=1)\n    if outputs:\n        series = []\n        for item in outputs:\n            vals = item.get(\"values\", {}) if isinstance(item, dict) else {}\n            if plot_var in vals:\n                series.append((float(item.get(\"t\", item.get(\"step\", len(series)))), float(vals[plot_var])))\n        if series:\n            xs = [a for a, b in series]\n            ys = [b for a, b in series]\n            xmin, xmax = min(xs), max(xs)\n            ymin, ymax = min(ys), max(ys)\n            if abs(xmax - xmin) < 1e-12:\n                xmax = xmin + 1\n            if abs(ymax - ymin) < 1e-12:\n                ymax = ymin + 1\n            pad = (ymax - ymin) * 0.08\n            ymin -= pad\n            ymax += pad\n            points = []\n            for x, y in series:\n                px = plot_x + (x - xmin) / (xmax - xmin) * plot_w\n                py = plot_y + plot_h - (y - ymin) / (ymax - ymin) * plot_h\n                points.append((px, py))\n            api.draw_polyline(points, fill=\"#111111\", width=2)\n            api.draw_text(plot_x, plot_y + plot_h + 8, f\"{plot_var}: min={min(ys):.4g}, max={max(ys):.4g}, n={len(series)}\", font_size=8, fill=\"#555555\")\n    else:\n        api.draw_text(plot_x + 12, plot_y + 16, \"Run action to simulate and store outputs.\", font_size=10, fill=\"#777777\")\n    y = h - 45\n    api.draw_text(10, y, \"parameters: \" + json.dumps(props.get(\"parameters\", {}), ensure_ascii=False), font_size=8, fill=\"#555555\", width=w - 20)\n    api.draw_text(10, y + 15, \"notes: \" + str(props.get(\"experiment_notes\", \"\")), font_size=8, fill=\"#555555\", width=w - 20)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    model_type = str(props.get(\"model_type\", \"discrete\")).lower()\n    variables = list(props.get(\"variables\", [\"x\"]))\n    parameters = props.get(\"parameters\", {}) if isinstance(props.get(\"parameters\", {}), dict) else {}\n    state = {name: float(props.get(\"initial_conditions\", {}).get(name, 0.0)) for name in variables}\n    steps = max(1, int(props.get(\"steps\", 80)))\n    dt = float(props.get(\"dt\", 0.1))\n    outputs = []\n    for step in range(steps + 1):\n        t = step * dt\n        outputs.append({\"step\": step, \"t\": t, \"values\": dict(state)})\n        if step == steps:\n            break\n        env = _safe_env(parameters, state, t, step)\n        if model_type in {\"ode\", \"ode_euler\", \"continuous\"}:\n            equations = props.get(\"equations\", {}) if isinstance(props.get(\"equations\", {}), dict) else {}\n            next_state = dict(state)\n            for name in variables:\n                rhs = str(equations.get(name, \"0\"))\n                next_state[name] = float(state[name]) + dt * float(eval(rhs, {\"__builtins__\": {}}, env))\n            state = next_state\n        else:\n            rules = props.get(\"update_rules\", {}) if isinstance(props.get(\"update_rules\", {}), dict) else {}\n            next_state = dict(state)\n            for name in variables:\n                rhs = str(rules.get(name, name))\n                next_state[name] = float(eval(rhs, {\"__builtins__\": {}}, env))\n            state = next_state\n    props[\"outputs\"] = outputs\n    props[\"simulated_at\"] = datetime.datetime.now().replace(microsecond=0).isoformat()\n    api.log(f\"Simulation completed with {len(outputs)} stored state(s).\")\n",
    "description": "Variables, parameters, equations, update rules, numerical methods, outputs, plots, and experiment notes.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "code-block": {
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
      "background": "#fff7e6",
      "text_fill": "#142c4a",
      "header_fill": "#142c4a",
      "title_fill": "#fff7e6",
      "language_fill": "#d8ae52",
      "gutter_fill": "#d8ae52",
      "line_number_fill": "#142c4a",
      "border_fill": "#d8ae52",
      "gutter_rule_fill": "#142c4a",
      "footer_fill": "#142c4a",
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
        "default": "#fff7e6",
        "description": "",
        "schema_version": 1
      },
      "text_fill": {
        "type": "string",
        "default": "#142c4a",
        "description": "",
        "schema_version": 1
      },
      "header_fill": {
        "type": "string",
        "default": "#142c4a",
        "description": "",
        "schema_version": 1
      },
      "title_fill": {
        "type": "string",
        "default": "#fff7e6",
        "description": "",
        "schema_version": 1
      },
      "language_fill": {
        "type": "string",
        "default": "#d8ae52",
        "description": "",
        "schema_version": 1
      },
      "gutter_fill": {
        "type": "string",
        "default": "#d8ae52",
        "description": "",
        "schema_version": 1
      },
      "line_number_fill": {
        "type": "string",
        "default": "#142c4a",
        "description": "",
        "schema_version": 1
      },
      "border_fill": {
        "type": "string",
        "default": "#d8ae52",
        "description": "",
        "schema_version": 1
      },
      "gutter_rule_fill": {
        "type": "string",
        "default": "#142c4a",
        "description": "",
        "schema_version": 1
      },
      "footer_fill": {
        "type": "string",
        "default": "#142c4a",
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
    "program": "def draw(api, widget, page, session):\n    api.draw_code_block()\n\n\ndef action(api, widget, page, session):\n    p = widget.setdefault(\"properties\", {})\n    code = str(p.get(\"code\", \"\"))\n    p[\"metadata\"] = {\n        \"language\": p.get(\"language\", \"text\"),\n        \"line_count\": len(code.replace(\"\\r\\n\", \"\\n\").replace(\"\\r\", \"\\n\").split(\"\\n\")),\n        \"character_count\": len(code),\n        \"updated_at\": datetime.datetime.now().replace(microsecond=0).isoformat(),\n    }\n    api.log(f\"Code block indexed {p['metadata']['line_count']} line(s).\")\n",
    "description": "JSON-persistent code block widget with line numbering and code metadata.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "crossword": {
    "kind": "crossword",
    "name": "Crossword Puzzle",
    "width": 690,
    "height": 870,
    "properties": {
      "title": "Mathematics crossword",
      "subtitle": "Use the clues to complete the grid.",
      "grid": [
        [
          "A",
          "X",
          "I",
          "O",
          "M",
          ""
        ],
        [
          "",
          "",
          "",
          "",
          "A",
          ""
        ],
        [
          "P",
          "R",
          "O",
          "O",
          "F",
          ""
        ],
        [
          "",
          "",
          "",
          "",
          "R",
          ""
        ],
        [
          "G",
          "R",
          "A",
          "P",
          "H",
          ""
        ]
      ],
      "number_map": {
        "0,0": 1,
        "2,0": 2,
        "4,0": 3
      },
      "across_clues": [
        "1. Statement accepted as true",
        "2. Logical argument",
        "3. Vertices joined by edges"
      ],
      "down_clues": [],
      "entries": [],
      "source_entries": [
        {
          "word": "axiom",
          "clue": "A statement accepted as true"
        },
        {
          "word": "proof",
          "clue": "A logical argument"
        },
        {
          "word": "matrix",
          "clue": "A rectangular array of entries"
        }
      ],
      "unplaced": [],
      "seed": "",
      "max_grid_size": 48,
      "attempts": 120,
      "allow_disconnected": false,
      "auto_generate": true,
      "placement_mode": "intelligent",
      "generation": {},
      "show_solution": false,
      "semantic_role": "puzzle"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Mathematics crossword",
        "description": "Puzzle title.",
        "schema_version": 1
      },
      "subtitle": {
        "type": "string",
        "default": "Use the clues to complete the grid.",
        "description": "Optional subtitle.",
        "schema_version": 1
      },
      "grid": {
        "type": "array",
        "default": [],
        "description": "Grid rows. Empty cells are empty strings.",
        "schema_version": 1
      },
      "number_map": {
        "type": "object",
        "default": {},
        "description": "Cell numbers keyed as row,col.",
        "schema_version": 1
      },
      "across_clues": {
        "type": "array",
        "default": [],
        "description": "Across clue strings.",
        "schema_version": 1
      },
      "down_clues": {
        "type": "array",
        "default": [],
        "description": "Down clue strings.",
        "schema_version": 1
      },
      "entries": {
        "type": "array",
        "default": [],
        "description": "Placed word records.",
        "schema_version": 1
      },
      "source_entries": {
        "type": "array",
        "default": [],
        "description": "Original word/clue records used when regenerating. Records may include direction: across or down.",
        "schema_version": 1
      },
      "unplaced": {
        "type": "array",
        "default": [],
        "description": "Words that could not be placed.",
        "schema_version": 1
      },
      "seed": {
        "type": "any",
        "default": "",
        "description": "Optional deterministic generation seed.",
        "schema_version": 1
      },
      "max_grid_size": {
        "type": "integer",
        "default": 48,
        "min": 12,
        "max": 96,
        "description": "Largest grid size to try when regenerating.",
        "schema_version": 1
      },
      "attempts": {
        "type": "integer",
        "default": 120,
        "min": 1,
        "max": 1000,
        "description": "Layout attempts per grid size.",
        "schema_version": 1
      },
      "allow_disconnected": {
        "type": "boolean",
        "default": false,
        "description": "Allow isolated clusters when a connected placement cannot fit.",
        "schema_version": 1
      },
      "auto_generate": {
        "type": "boolean",
        "default": true,
        "description": "Automatically place answer letters from source_entries.",
        "schema_version": 1
      },
      "placement_mode": {
        "type": "string",
        "default": "intelligent",
        "choices": [
          "intelligent",
          "manual"
        ],
        "description": "Crossword letter placement strategy.",
        "schema_version": 1
      },
      "generation": {
        "type": "object",
        "default": {},
        "description": "Generation metadata.",
        "schema_version": 1
      },
      "show_solution": {
        "type": "boolean",
        "default": false,
        "description": "Render answer letters in cells.",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "puzzle",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _grid(props):\n    raw = props.get(\"grid\", [])\n    rows = []\n    for row in raw:\n        if isinstance(row, str):\n            rows.append([ch if ch != \".\" else \"\" for ch in row])\n        elif isinstance(row, list):\n            rows.append([str(cell or \"\").upper()[:1] for cell in row])\n    return rows\n\n\ndef _draw_clue_list(api, title, clues, x, y, width, max_items=12):\n    api.draw_text(x, y, title, font_size=11, bold=True)\n    y += 17\n    for clue in list(clues or [])[:max_items]:\n        api.draw_text(x + 4, y, clue, font_size=8, width=width - 8)\n        y += 24\n    return y\n\n\ndef _regenerate(props):\n    source = props.get(\"source_entries\") or props.get(\"entries\", [])\n    data = build_crossword_data(\n        source,\n        size=None,\n        seed=props.get(\"seed\") or None,\n        max_size=int(props.get(\"max_grid_size\", 48) or 48),\n        attempts=int(props.get(\"attempts\", 120) or 120),\n        allow_disconnected=bool(props.get(\"allow_disconnected\", False)),\n    )\n    for key, value in data.items():\n        props[key] = value\n    props[\"placement_mode\"] = \"intelligent\"\n    return data\n\n\ndef on_create(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    if props.get(\"auto_generate\", True) and props.get(\"placement_mode\", \"intelligent\") != \"manual\":\n        _regenerate(props)\n\n\ndef validate(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    if props.get(\"auto_generate\", True) and props.get(\"placement_mode\", \"intelligent\") != \"manual\":\n        _regenerate(props)\n    return True\n\n\ndef draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    w = int(widget.get(\"width\", 690))\n    h = int(widget.get(\"height\", 870))\n    grid = _grid(props)\n    rows = max(1, len(grid))\n    cols = max(1, max((len(row) for row in grid), default=1))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(18, 14, props.get(\"title\", \"Crossword\"), font_size=20, bold=True, width=w - 36)\n    subtitle = str(props.get(\"subtitle\", \"\"))\n    if subtitle:\n        api.draw_text(18, 42, subtitle, font_size=11, fill=\"#555555\", width=w - 36)\n    top = 72\n    grid_area_h = min(h * 0.54, h - 260)\n    cell = max(10, min((w - 48) / cols, grid_area_h / rows))\n    grid_w = cell * cols\n    grid_h = cell * rows\n    gx = (w - grid_w) / 2\n    gy = top\n    numbers = props.get(\"number_map\", {}) if isinstance(props.get(\"number_map\", {}), dict) else {}\n    for r in range(rows):\n        row = grid[r] if r < len(grid) else []\n        for c in range(cols):\n            ch = row[c] if c < len(row) else \"\"\n            x = gx + c * cell\n            y = gy + r * cell\n            if ch:\n                api.draw_rectangle(x, y, x + cell, y + cell, outline=\"#111111\", fill=\"#ffffff\", width=1)\n                key = f\"{r},{c}\"\n                if key in numbers:\n                    api.draw_text(x + 2, y + 1, numbers[key], font_size=max(5, int(cell * 0.22)), fill=\"#555555\")\n                if props.get(\"show_solution\", False):\n                    api.draw_text(x + cell / 2, y + cell / 2 - 6, ch, font_size=max(8, int(cell * 0.44)), anchor=\"center\", bold=True)\n            else:\n                api.draw_rectangle(x, y, x + cell, y + cell, outline=\"#111111\", fill=\"#111111\", width=1)\n    clue_y = gy + grid_h + 18\n    half = (w - 54) / 2\n    _draw_clue_list(api, \"Across\", props.get(\"across_clues\", []), 18, clue_y, half)\n    _draw_clue_list(api, \"Down\", props.get(\"down_clues\", []), 36 + half, clue_y, half)\n    unplaced = props.get(\"unplaced\", [])\n    if unplaced:\n        api.draw_text(18, h - 24, \"Unplaced: \" + \", \".join(map(str, unplaced)), font_size=8, fill=\"#b00020\", width=w - 36)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    _regenerate(props)\n    props[\"auto_generate\"] = True\n    total = len(props.get(\"across_clues\", [])) + len(props.get(\"down_clues\", []))\n    api.log(f\"Crossword regenerated: {total} clue(s), {len(props.get('unplaced', []))} unplaced word(s).\")\n",
    "description": "Programmatically populated crossword puzzle widget with compact grid, numbering, clues, and optional solution letters.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "document_export_controller": {
    "kind": "document_export_controller",
    "name": "Document Export Controller",
    "width": 520,
    "height": 300,
    "properties": {
      "title": "Mathematics whiteboard export",
      "author": "",
      "page_range": "all",
      "page_order": [],
      "include_grid": true,
      "include_page_titles": false,
      "include_widget_bounds": false,
      "include_metadata": true,
      "exclude_hidden_widgets": true,
      "one_file_per_page": false,
      "theorem_numbering": "by-page",
      "figure_numbering": "by-page",
      "export_profile_name": "default",
      "semantic_role": "controller"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Mathematics whiteboard export",
        "description": "",
        "schema_version": 1
      },
      "author": {
        "type": "string",
        "default": "",
        "description": "",
        "schema_version": 1
      },
      "page_range": {
        "type": "string",
        "default": "all",
        "description": "",
        "schema_version": 1
      },
      "page_order": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "include_grid": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "include_page_titles": {
        "type": "boolean",
        "default": false,
        "description": "",
        "schema_version": 1
      },
      "include_widget_bounds": {
        "type": "boolean",
        "default": false,
        "description": "",
        "schema_version": 1
      },
      "include_metadata": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "exclude_hidden_widgets": {
        "type": "boolean",
        "default": true,
        "description": "",
        "schema_version": 1
      },
      "one_file_per_page": {
        "type": "boolean",
        "default": false,
        "description": "",
        "schema_version": 1
      },
      "theorem_numbering": {
        "type": "string",
        "default": "by-page",
        "description": "",
        "schema_version": 1
      },
      "figure_numbering": {
        "type": "string",
        "default": "by-page",
        "description": "",
        "schema_version": 1
      },
      "export_profile_name": {
        "type": "string",
        "default": "default",
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "controller",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    w = int(widget.get(\"width\", 520))\n    h = int(widget.get(\"height\", 300))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_rectangle(0, 0, w, 38, outline=\"#111111\", fill=\"#f4f4f4\", width=1)\n    api.draw_text(12, 10, \"Document Export Controller\", font_size=14, bold=True)\n    y = 56\n    rows = [\n        (\"title\", props.get(\"title\", \"\")),\n        (\"author\", props.get(\"author\", \"\")),\n        (\"page range\", props.get(\"page_range\", \"all\")),\n        (\"page order\", props.get(\"page_order\", [])),\n        (\"grid\", props.get(\"include_grid\", True)),\n        (\"titles\", props.get(\"include_page_titles\", False)),\n        (\"bounds\", props.get(\"include_widget_bounds\", False)),\n        (\"metadata\", props.get(\"include_metadata\", True)),\n        (\"exclude hidden\", props.get(\"exclude_hidden_widgets\", True)),\n        (\"one file/page\", props.get(\"one_file_per_page\", False)),\n        (\"theorem numbering\", props.get(\"theorem_numbering\", \"by-page\")),\n        (\"figure numbering\", props.get(\"figure_numbering\", \"by-page\")),\n    ]\n    for key, value in rows:\n        api.draw_text(16, y, str(key), font_size=9, bold=True)\n        api.draw_text(140, y, str(value), font_size=9, width=w - 155)\n        y += 17\n    api.draw_text(16, h - 22, \"Run action to write these settings into session.export_settings.pdf.\", font_size=8, fill=\"#777777\", width=w - 32)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    pdf = session.setdefault(\"export_settings\", {}).setdefault(\"pdf\", {})\n    pdf.update({\n        \"title\": props.get(\"title\", session.get(\"title\", \"\")),\n        \"author\": props.get(\"author\", \"\"),\n        \"page_range\": props.get(\"page_range\", \"all\"),\n        \"include_grid\": bool(props.get(\"include_grid\", True)),\n        \"include_page_titles\": bool(props.get(\"include_page_titles\", False)),\n        \"include_widget_bounds\": bool(props.get(\"include_widget_bounds\", False)),\n        \"include_metadata\": bool(props.get(\"include_metadata\", True)),\n        \"exclude_hidden_widgets\": bool(props.get(\"exclude_hidden_widgets\", True)),\n        \"one_file_per_page\": bool(props.get(\"one_file_per_page\", False)),\n        \"native_vector_first\": True,\n        \"image_fallback\": bool(props.get(\"image_fallback\", False)),\n        \"warning_log\": True,\n    })\n    session[\"title\"] = props.get(\"title\", session.get(\"title\", \"Untitled mathematics session\")) or session.get(\"title\", \"Untitled mathematics session\")\n    props[\"last_applied_at\"] = datetime.datetime.now().replace(microsecond=0).isoformat()\n    api.log(\"Document export settings written to session.export_settings.pdf.\")\n",
    "description": "Programmable PDF publishing controller that writes export preferences back into the JSON session.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "formal_math": {
    "kind": "formal_math",
    "name": "Formal Definition / Theorem / Proof",
    "width": 560,
    "height": 360,
    "properties": {
      "record_type": "theorem",
      "title": "Non-negativity of absolute value",
      "statement": "For every real number x, the absolute value of x is greater than or equal to zero.",
      "hypotheses": [
        "x ∈ ℝ"
      ],
      "dependencies": [
        "definition:absolute_value",
        "order:real_numbers"
      ],
      "proof_status": "draft",
      "proof_body": "Split into the cases x ≥ 0 and x < 0, then apply the definition of absolute value.",
      "proof_steps": [
        {
          "id": "s1",
          "kind": "case",
          "text": "If x ≥ 0, then |x| = x, hence |x| ≥ 0.",
          "depends_on": [
            "hypothesis:x ∈ ℝ"
          ],
          "status": "checked"
        },
        {
          "id": "s2",
          "kind": "case",
          "text": "If x < 0, then |x| = -x, and -x > 0.",
          "depends_on": [
            "definition:absolute_value"
          ],
          "status": "checked"
        },
        {
          "id": "s3",
          "kind": "conclusion",
          "text": "Both cases imply |x| ≥ 0.",
          "depends_on": [
            "s1",
            "s2"
          ],
          "status": "checked"
        }
      ],
      "tags": [
        "analysis",
        "order",
        "example"
      ],
      "references": [],
      "linked_widgets": [],
      "render_mode": "record",
      "semantic_role": "claim"
    },
    "properties_schema": {
      "record_type": {
        "type": "string",
        "default": "theorem",
        "description": "",
        "schema_version": 1
      },
      "title": {
        "type": "string",
        "default": "Non-negativity of absolute value",
        "description": "",
        "schema_version": 1
      },
      "statement": {
        "type": "string",
        "default": "For every real number x, the absolute value of x is greater than or equal to zero.",
        "description": "",
        "schema_version": 1
      },
      "hypotheses": {
        "type": "array",
        "default": [
          "x ∈ ℝ"
        ],
        "description": "",
        "schema_version": 1
      },
      "dependencies": {
        "type": "array",
        "default": [
          "definition:absolute_value",
          "order:real_numbers"
        ],
        "description": "",
        "schema_version": 1
      },
      "proof_status": {
        "type": "string",
        "default": "draft",
        "description": "",
        "schema_version": 1
      },
      "proof_body": {
        "type": "string",
        "default": "Split into the cases x ≥ 0 and x < 0, then apply the definition of absolute value.",
        "description": "",
        "schema_version": 1
      },
      "proof_steps": {
        "type": "array",
        "default": [
          {
            "id": "s1",
            "kind": "case",
            "text": "If x ≥ 0, then |x| = x, hence |x| ≥ 0.",
            "depends_on": [
              "hypothesis:x ∈ ℝ"
            ],
            "status": "checked"
          },
          {
            "id": "s2",
            "kind": "case",
            "text": "If x < 0, then |x| = -x, and -x > 0.",
            "depends_on": [
              "definition:absolute_value"
            ],
            "status": "checked"
          },
          {
            "id": "s3",
            "kind": "conclusion",
            "text": "Both cases imply |x| ≥ 0.",
            "depends_on": [
              "s1",
              "s2"
            ],
            "status": "checked"
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "tags": {
        "type": "array",
        "default": [
          "analysis",
          "order",
          "example"
        ],
        "description": "",
        "schema_version": 1
      },
      "references": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "linked_widgets": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "render_mode": {
        "type": "string",
        "default": "record",
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "claim",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _wrap(value, width=70):\n    words = str(value or \"\").replace(\"\\n\", \" \\n \").split()\n    lines = []\n    current = \"\"\n    for word in words:\n        if word == \"\\n\":\n            if current:\n                lines.append(current)\n                current = \"\"\n            continue\n        if len(current) + len(word) + 1 > width:\n            if current:\n                lines.append(current)\n            current = word\n        else:\n            current = word if not current else current + \" \" + word\n    if current:\n        lines.append(current)\n    return lines or [\"\"]\n\n\ndef _props(widget):\n    p = widget.setdefault(\"properties\", {})\n    p.setdefault(\"record_type\", \"theorem\")\n    p.setdefault(\"title\", \"Formal mathematical record\")\n    p.setdefault(\"statement\", \"State the definition, proposition, lemma, theorem, corollary, conjecture, example, or counterexample here.\")\n    p.setdefault(\"hypotheses\", [])\n    p.setdefault(\"dependencies\", [])\n    p.setdefault(\"proof_status\", \"draft\")\n    p.setdefault(\"proof_body\", \"\")\n    p.setdefault(\"proof_steps\", [])\n    p.setdefault(\"tags\", [])\n    p.setdefault(\"references\", [])\n    p.setdefault(\"linked_widgets\", [])\n    p.setdefault(\"render_mode\", \"record\")\n    return p\n\n\ndef draw(api, widget, page, session):\n    p = _props(widget)\n    w = int(widget.get(\"width\", 560))\n    h = int(widget.get(\"height\", 360))\n    mode = str(p.get(\"render_mode\", \"record\"))\n    status = str(p.get(\"proof_status\", \"draft\"))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    header = f\"{str(p.get('record_type', 'theorem')).upper()}: {p.get('title', '')}\"\n    api.draw_rectangle(0, 0, w, 38, outline=\"#111111\", fill=\"#f3f3f3\", width=1)\n    api.draw_text(10, 9, header, font_size=15, fill=\"#111111\", bold=True, width=w - 20)\n    api.draw_text(w - 116, 10, f\"status: {status}\", font_size=9, fill=\"#555555\")\n\n    if mode == \"dependency_graph\":\n        deps = list(p.get(\"dependencies\", []))\n        cx = w / 2\n        cy = h / 2 + 20\n        api.draw_oval(cx - 58, cy - 28, cx + 58, cy + 28, outline=\"#111111\", fill=\"#ffffff\", width=2)\n        api.draw_text(cx, cy - 6, p.get(\"record_type\", \"record\"), font_size=11, anchor=\"center\", bold=True)\n        radius = min(w, h) / 2 - 70\n        for index, dep in enumerate(deps or [\"no dependencies\"]):\n            angle = 2 * math.pi * index / max(1, len(deps or [1]))\n            x = cx + math.cos(angle) * radius\n            y = cy + math.sin(angle) * radius\n            api.draw_oval(x - 46, y - 20, x + 46, y + 20, outline=\"#777777\", fill=\"#fafafa\", width=1)\n            api.draw_line(x, y, cx, cy, fill=\"#777777\", width=1, arrow=\"last\")\n            api.draw_text(x, y - 6, dep, font_size=8, anchor=\"center\", width=82)\n        return\n\n    y = 50\n    api.draw_text(10, y, \"Statement\", font_size=11, bold=True)\n    y += 18\n    for line in _wrap(p.get(\"statement\", \"\"), 78):\n        api.draw_text(16, y, line, font_size=10, width=w - 30)\n        y += 14\n    y += 4\n    if p.get(\"hypotheses\"):\n        api.draw_text(10, y, \"Hypotheses\", font_size=11, bold=True)\n        y += 17\n        for item in p.get(\"hypotheses\", [])[:5]:\n            api.draw_text(18, y, f\"• {item}\", font_size=9, width=w - 32)\n            y += 13\n    if p.get(\"dependencies\"):\n        api.draw_text(10, y, \"Dependencies\", font_size=11, bold=True)\n        y += 17\n        api.draw_text(18, y, \", \".join(map(str, p.get(\"dependencies\", []))), font_size=9, fill=\"#444444\", width=w - 32)\n        y += 26\n\n    steps = list(p.get(\"proof_steps\", []))\n    if mode == \"proof_tree\":\n        api.draw_text(10, y, \"Proof tree\", font_size=11, bold=True)\n        y += 20\n        node_w = min(160, max(120, (w - 40) / max(1, min(3, len(steps) or 1))))\n        for index, step in enumerate(steps[:9]):\n            col = index % 3\n            row = index // 3\n            x = 16 + col * (node_w + 16)\n            box_y = y + row * 70\n            api.draw_rectangle(x, box_y, x + node_w, box_y + 50, outline=\"#333333\", fill=\"#ffffff\", width=1)\n            api.draw_text(x + 6, box_y + 5, f\"{step.get('id', index + 1)} · {step.get('kind', 'step')}\", font_size=8, bold=True, width=int(node_w) - 12)\n            api.draw_text(x + 6, box_y + 19, step.get(\"text\", \"\"), font_size=7, width=int(node_w) - 12)\n        return\n\n    api.draw_text(10, y, \"Proof steps\", font_size=11, bold=True)\n    y += 18\n    if not steps:\n        api.draw_text(18, y, \"No proof steps yet. Run action to create a first step or edit JSON directly.\", font_size=9, fill=\"#777777\", width=w - 36)\n    for index, step in enumerate(steps[:8], start=1):\n        label = f\"{index}. [{step.get('status', 'draft')}] {step.get('kind', 'step')}\"\n        api.draw_text(16, y, label, font_size=9, bold=True, width=w - 32)\n        y += 13\n        api.draw_text(28, y, step.get(\"text\", \"\"), font_size=8, fill=\"#333333\", width=w - 44)\n        y += 25\n    tags = \", \".join(map(str, p.get(\"tags\", [])))\n    if tags:\n        api.draw_text(10, h - 22, f\"tags: {tags}\", font_size=8, fill=\"#666666\", width=w - 20)\n\n\ndef action(api, widget, page, session):\n    p = _props(widget)\n    if not p.get(\"proof_steps\"):\n        p[\"proof_steps\"] = [{\"id\": \"s1\", \"kind\": \"proof-step\", \"text\": \"Write the first proof step here.\", \"depends_on\": [], \"status\": \"draft\"}]\n    checked = sum(1 for step in p.get(\"proof_steps\", []) if str(step.get(\"status\", \"\")).lower() in {\"checked\", \"proved\", \"complete\"})\n    total = len(p.get(\"proof_steps\", []))\n    p[\"proof_summary\"] = {\"checked_steps\": checked, \"total_steps\": total, \"updated_at\": datetime.datetime.now().replace(microsecond=0).isoformat()}\n    widget[\"modified_at\"] = p[\"proof_summary\"][\"updated_at\"]\n    api.log(f\"Formal record checked: {checked}/{total} proof steps marked checked.\")\n",
    "description": "Structured records for definitions, axioms, lemmas, theorems, corollaries, conjectures, examples, counterexamples, and proof steps.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "formula": {
    "kind": "formula",
    "name": "Formula",
    "width": 470,
    "height": 92,
    "properties": {
      "formula": "∀x ∈ ℝ,  |x| ≥ 0",
      "font_size": 26,
      "fill": "#111111"
    },
    "properties_schema": {
      "formula": {
        "type": "string",
        "default": "∀x ∈ ℝ,  |x| ≥ 0",
        "description": "",
        "schema_version": 1
      },
      "font_size": {
        "type": "integer",
        "default": 26,
        "description": "",
        "schema_version": 1
      },
      "fill": {
        "type": "string",
        "default": "#111111",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    formula = props.get(\"formula\", \"∀x ∈ ℝ, |x| ≥ 0\")\n    font_size = int(props.get(\"font_size\", 26))\n    fill = props.get(\"fill\", \"#111111\")\n    api.draw_rectangle(0, 0, widget.get(\"width\", 420), widget.get(\"height\", 80), outline=\"#dddddd\", fill=\"\")\n    api.draw_text(12, 12, formula, font_size=font_size, fill=fill, width=int(widget.get(\"width\", 420)) - 24)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    props[\"formula\"] = props.get(\"formula\", \"∀x ∈ ℝ, |x| ≥ 0\")\n    api.log(\"Formula widget action checked the formula property.\")\n",
    "description": "Unicode mathematical formula object.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "free_program": {
    "kind": "free_program",
    "name": "Free Program Widget",
    "width": 360,
    "height": 220,
    "properties": {
      "title": "custom widget"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "custom widget",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    w = int(widget.get(\"width\", 360))\n    h = int(widget.get(\"height\", 220))\n    title = widget.get(\"properties\", {}).get(\"title\", \"custom widget\")\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"\")\n    api.draw_text(10, 10, title, font_size=18, fill=\"#111111\")\n    api.draw_text(10, 42, \"Edit this widget program to draw any mathematical object.\", font_size=12, fill=\"#555555\", width=w - 20)\n    cx, cy = w / 2, h / 2 + 20\n    r = min(w, h) / 5\n    api.draw_oval(cx - r, cy - r, cx + r, cy + r, outline=\"#111111\", width=2)\n    api.draw_line(cx - r, cy, cx + r, cy, fill=\"#111111\", width=1)\n    api.draw_line(cx, cy - r, cx, cy + r, fill=\"#111111\", width=1)\n\n\ndef action(api, widget, page, session):\n    api.log(\"Free program widget action executed. Use api.create_widget, api.update_widget, and api.delete_widget for CRUD.\")\n",
    "description": "Blank programmable widget with full drawing API access.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "geometry_construction": {
    "kind": "geometry_construction",
    "name": "Geometric Construction and Diagram",
    "width": 560,
    "height": 380,
    "properties": {
      "title": "Construction logic",
      "objects": [
        {
          "id": "A",
          "type": "point",
          "x": 90,
          "y": 260,
          "label": "A"
        },
        {
          "id": "B",
          "type": "point",
          "x": 300,
          "y": 120,
          "label": "B"
        },
        {
          "id": "C",
          "type": "point",
          "x": 420,
          "y": 280,
          "label": "C"
        },
        {
          "id": "AB",
          "type": "segment",
          "p1": "A",
          "p2": "B",
          "label": "AB"
        },
        {
          "id": "BC",
          "type": "segment",
          "p1": "B",
          "p2": "C",
          "label": "BC"
        },
        {
          "id": "circ_A",
          "type": "circle",
          "center": "A",
          "through": "B",
          "label": "circle(A,B)"
        },
        {
          "id": "v",
          "type": "vector",
          "from": "A",
          "to": "C",
          "label": "v"
        }
      ],
      "construction_steps": [
        "Place point A.",
        "Place point B.",
        "Construct circle with center A through B.",
        "Draw vector from A to C."
      ],
      "measurements": {},
      "constraints": [],
      "semantic_role": "figure"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Construction logic",
        "description": "",
        "schema_version": 1
      },
      "objects": {
        "type": "array",
        "default": [
          {
            "id": "A",
            "type": "point",
            "x": 90,
            "y": 260,
            "label": "A"
          },
          {
            "id": "B",
            "type": "point",
            "x": 300,
            "y": 120,
            "label": "B"
          },
          {
            "id": "C",
            "type": "point",
            "x": 420,
            "y": 280,
            "label": "C"
          },
          {
            "id": "AB",
            "type": "segment",
            "p1": "A",
            "p2": "B",
            "label": "AB"
          },
          {
            "id": "BC",
            "type": "segment",
            "p1": "B",
            "p2": "C",
            "label": "BC"
          },
          {
            "id": "circ_A",
            "type": "circle",
            "center": "A",
            "through": "B",
            "label": "circle(A,B)"
          },
          {
            "id": "v",
            "type": "vector",
            "from": "A",
            "to": "C",
            "label": "v"
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "construction_steps": {
        "type": "array",
        "default": [
          "Place point A.",
          "Place point B.",
          "Construct circle with center A through B.",
          "Draw vector from A to C."
        ],
        "description": "",
        "schema_version": 1
      },
      "measurements": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "constraints": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "figure",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _point_map(objects):\n    points = {}\n    for obj in objects:\n        if obj.get(\"type\") == \"point\" and \"x\" in obj and \"y\" in obj:\n            points[obj.get(\"id\")] = (float(obj.get(\"x\", 0)), float(obj.get(\"y\", 0)))\n    return points\n\n\ndef _object_map(objects):\n    return {obj.get(\"id\"): obj for obj in objects if obj.get(\"id\")}\n\n\ndef _line_points(obj, points):\n    p1 = points.get(obj.get(\"p1\")) or points.get(obj.get(\"from\"))\n    p2 = points.get(obj.get(\"p2\")) or points.get(obj.get(\"to\"))\n    return p1, p2\n\n\ndef _line_intersection(a, b, points):\n    p = _line_points(a, points)\n    q = _line_points(b, points)\n    if not p[0] or not p[1] or not q[0] or not q[1]:\n        return None\n    x1, y1 = p[0]\n    x2, y2 = p[1]\n    x3, y3 = q[0]\n    x4, y4 = q[1]\n    den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)\n    if abs(den) < 1e-9:\n        return None\n    px = ((x1*y2 - y1*x2) * (x3 - x4) - (x1 - x2) * (x3*y4 - y3*x4)) / den\n    py = ((x1*y2 - y1*x2) * (y3 - y4) - (y1 - y2) * (x3*y4 - y3*x4)) / den\n    return px, py\n\n\ndef draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    objects = list(props.get(\"objects\", []))\n    points = _point_map(objects)\n    objmap = _object_map(objects)\n    w = int(widget.get(\"width\", 560))\n    h = int(widget.get(\"height\", 380))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(10, 8, props.get(\"title\", \"Geometric construction\"), font_size=14, bold=True)\n    api.draw_grid(step=40, fill=\"#f0f0f0\")\n    for obj in objects:\n        typ = obj.get(\"type\")\n        if typ == \"intersection\":\n            sources = obj.get(\"sources\", [])\n            if len(sources) >= 2:\n                hit = _line_intersection(objmap.get(sources[0], {}), objmap.get(sources[1], {}), points)\n                if hit:\n                    points[obj.get(\"id\")] = hit\n        elif typ == \"circle\":\n            center = points.get(obj.get(\"center\"))\n            if center:\n                if obj.get(\"through\") in points:\n                    tx, ty = points[obj.get(\"through\")]\n                    r = math.hypot(tx - center[0], ty - center[1])\n                else:\n                    r = float(obj.get(\"radius\", 40))\n                api.draw_oval(center[0] - r, center[1] - r, center[0] + r, center[1] + r, outline=obj.get(\"outline\", \"#555555\"), fill=\"\", width=int(obj.get(\"width\", 1)))\n                if obj.get(\"label\"):\n                    api.draw_text(center[0] + r + 5, center[1], obj.get(\"label\"), font_size=8, fill=\"#555555\")\n        elif typ in {\"segment\", \"line\", \"ray\"}:\n            p1, p2 = _line_points(obj, points)\n            if p1 and p2:\n                x1, y1 = p1\n                x2, y2 = p2\n                if typ == \"line\":\n                    dx, dy = x2 - x1, y2 - y1\n                    length = math.hypot(dx, dy) or 1\n                    x1 -= dx / length * 1000\n                    y1 -= dy / length * 1000\n                    x2 += dx / length * 1000\n                    y2 += dy / length * 1000\n                arrow = \"last\" if typ == \"ray\" else \"none\"\n                api.draw_line(x1, y1, x2, y2, fill=obj.get(\"fill\", \"#111111\"), width=int(obj.get(\"width\", 2)), arrow=arrow)\n                if obj.get(\"label\"):\n                    api.draw_text((x1 + x2) / 2 + 4, (y1 + y2) / 2 + 4, obj.get(\"label\"), font_size=9)\n        elif typ == \"vector\":\n            p1, p2 = points.get(obj.get(\"from\")), points.get(obj.get(\"to\"))\n            if p1 and p2:\n                api.draw_vector(p1[0], p1[1], p2[0], p2[1], fill=obj.get(\"fill\", \"#111111\"), width=int(obj.get(\"width\", 2)), label=obj.get(\"label\", \"\"))\n        elif typ == \"polygon\":\n            pts = [points.get(pid) for pid in obj.get(\"points\", [])]\n            pts = [p for p in pts if p]\n            if len(pts) >= 3:\n                api.draw_polygon(pts, outline=obj.get(\"outline\", \"#111111\"), fill=obj.get(\"fill\", \"\"), width=int(obj.get(\"width\", 2)))\n    for pid, (x, y) in points.items():\n        api.draw_oval(x - 4, y - 4, x + 4, y + 4, outline=\"#111111\", fill=\"#111111\", width=1)\n        api.draw_text(x + 7, y - 10, pid, font_size=9)\n    steps = props.get(\"construction_steps\", [])\n    if steps:\n        api.draw_rectangle(w - 190, 40, w - 10, h - 10, outline=\"#dddddd\", fill=\"#fbfbfb\", width=1)\n        api.draw_text(w - 182, 48, \"construction\", font_size=10, bold=True)\n        y = 66\n        for index, step in enumerate(steps[:14], start=1):\n            api.draw_text(w - 182, y, f\"{index}. {step}\", font_size=7, width=165)\n            y += 18\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    objects = props.setdefault(\"objects\", [])\n    points = _point_map(objects)\n    objmap = _object_map(objects)\n    measurements = {}\n    for obj in objects:\n        if obj.get(\"type\") == \"segment\":\n            p1, p2 = _line_points(obj, points)\n            if p1 and p2:\n                measurements[obj.get(\"id\", \"segment\")] = {\"length\": math.hypot(p2[0] - p1[0], p2[1] - p1[1])}\n        if obj.get(\"type\") == \"intersection\":\n            sources = obj.get(\"sources\", [])\n            if len(sources) >= 2:\n                hit = _line_intersection(objmap.get(sources[0], {}), objmap.get(sources[1], {}), points)\n                if hit:\n                    obj[\"x\"], obj[\"y\"] = hit\n                    obj[\"computed_from\"] = sources\n                    points[obj.get(\"id\")] = hit\n    props[\"measurements\"] = measurements\n    props[\"validated_at\"] = datetime.datetime.now().replace(microsecond=0).isoformat()\n    api.log(f\"Geometry construction validated with {len(objects)} object(s) and {len(measurements)} measurement(s).\")\n",
    "description": "Geometry widget preserving construction records for points, lines, circles, polygons, vectors, intersections, measurements, and constraints.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "graph2d": {
    "kind": "graph2d",
    "name": "Function Graph",
    "width": 430,
    "height": 280,
    "properties": {
      "expression": "math.sin(x)",
      "xmin": -6.28318,
      "xmax": 6.28318,
      "ymin": -1.5,
      "ymax": 1.5,
      "samples": 240,
      "title": "y = sin(x)"
    },
    "properties_schema": {
      "expression": {
        "type": "string",
        "default": "math.sin(x)",
        "description": "",
        "schema_version": 1
      },
      "xmin": {
        "type": "number",
        "default": -6.28318,
        "description": "",
        "schema_version": 1
      },
      "xmax": {
        "type": "number",
        "default": 6.28318,
        "description": "",
        "schema_version": 1
      },
      "ymin": {
        "type": "number",
        "default": -1.5,
        "description": "",
        "schema_version": 1
      },
      "ymax": {
        "type": "number",
        "default": 1.5,
        "description": "",
        "schema_version": 1
      },
      "samples": {
        "type": "integer",
        "default": 240,
        "description": "",
        "schema_version": 1
      },
      "title": {
        "type": "string",
        "default": "y = sin(x)",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    expression = props.get(\"expression\", \"math.sin(x)\")\n    xmin = float(props.get(\"xmin\", -6.28318))\n    xmax = float(props.get(\"xmax\", 6.28318))\n    ymin = float(props.get(\"ymin\", -1.5))\n    ymax = float(props.get(\"ymax\", 1.5))\n    samples = int(props.get(\"samples\", 240))\n    title = props.get(\"title\", f\"y = {expression}\")\n    api.draw_rectangle(0, 0, widget.get(\"width\", 430), widget.get(\"height\", 280), outline=\"#111111\", fill=\"\")\n    api.draw_grid(step=40, fill=\"#eeeeee\")\n    api.draw_axes(xmin, xmax, ymin, ymax, fill=\"#777777\", width=1)\n    api.plot_function(expression, xmin, xmax, ymin, ymax, samples=samples, fill=\"#111111\", width=2)\n    api.draw_text(8, 8, title, font_size=13, fill=\"#111111\")\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    old = props.get(\"expression\", \"math.sin(x)\")\n    props[\"expression\"] = old\n    api.log(f\"Graph expression is {old}\")\n",
    "description": "Programmable two-dimensional function graph.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "graph_network_category": {
    "kind": "graph_network_category",
    "name": "Graph / Network / Category / Dependency",
    "width": 560,
    "height": 360,
    "properties": {
      "title": "Proof dependency map",
      "layout": "stored",
      "nodes": [
        {
          "id": "D1",
          "label": "Definition",
          "x": 90,
          "y": 110,
          "type": "definition"
        },
        {
          "id": "L1",
          "label": "Lemma",
          "x": 280,
          "y": 80,
          "type": "lemma"
        },
        {
          "id": "T1",
          "label": "Theorem",
          "x": 450,
          "y": 190,
          "type": "theorem"
        }
      ],
      "edges": [
        {
          "id": "e1",
          "source": "D1",
          "target": "L1",
          "label": "uses",
          "arrow": "last",
          "type": "dependency"
        },
        {
          "id": "e2",
          "source": "L1",
          "target": "T1",
          "label": "proves",
          "arrow": "last",
          "type": "implication"
        }
      ],
      "validation_rules": [
        "Every edge source and target must exist."
      ],
      "validation_report": [],
      "semantic_role": "diagram"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Proof dependency map",
        "description": "",
        "schema_version": 1
      },
      "layout": {
        "type": "string",
        "default": "stored",
        "description": "",
        "schema_version": 1
      },
      "nodes": {
        "type": "array",
        "default": [
          {
            "id": "D1",
            "label": "Definition",
            "x": 90,
            "y": 110,
            "type": "definition"
          },
          {
            "id": "L1",
            "label": "Lemma",
            "x": 280,
            "y": 80,
            "type": "lemma"
          },
          {
            "id": "T1",
            "label": "Theorem",
            "x": 450,
            "y": 190,
            "type": "theorem"
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "edges": {
        "type": "array",
        "default": [
          {
            "id": "e1",
            "source": "D1",
            "target": "L1",
            "label": "uses",
            "arrow": "last",
            "type": "dependency"
          },
          {
            "id": "e2",
            "source": "L1",
            "target": "T1",
            "label": "proves",
            "arrow": "last",
            "type": "implication"
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "validation_rules": {
        "type": "array",
        "default": [
          "Every edge source and target must exist."
        ],
        "description": "",
        "schema_version": 1
      },
      "validation_report": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "diagram",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _node_map(nodes):\n    return {node.get(\"id\"): node for node in nodes if node.get(\"id\")}\n\n\ndef draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    nodes = props.setdefault(\"nodes\", [])\n    edges = props.setdefault(\"edges\", [])\n    w = int(widget.get(\"width\", 560))\n    h = int(widget.get(\"height\", 360))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(10, 8, props.get(\"title\", \"Graph / network / category diagram\"), font_size=14, bold=True)\n    lookup = _node_map(nodes)\n    for edge in edges:\n        src = lookup.get(edge.get(\"source\"))\n        dst = lookup.get(edge.get(\"target\"))\n        if not src or not dst:\n            continue\n        x1, y1 = float(src.get(\"x\", 0)), float(src.get(\"y\", 0))\n        x2, y2 = float(dst.get(\"x\", 0)), float(dst.get(\"y\", 0))\n        api.draw_line(x1, y1, x2, y2, fill=edge.get(\"fill\", \"#555555\"), width=int(edge.get(\"width\", 2)), arrow=edge.get(\"arrow\", \"last\"))\n        if edge.get(\"label\"):\n            api.draw_text((x1 + x2) / 2 + 5, (y1 + y2) / 2 + 5, edge.get(\"label\"), font_size=8, fill=\"#555555\")\n    for node in nodes:\n        x, y = float(node.get(\"x\", 0)), float(node.get(\"y\", 0))\n        rx = float(node.get(\"rx\", 42))\n        ry = float(node.get(\"ry\", 24))\n        api.draw_oval(x - rx, y - ry, x + rx, y + ry, outline=node.get(\"outline\", \"#111111\"), fill=node.get(\"fill\", \"#ffffff\"), width=int(node.get(\"width\", 2)))\n        api.draw_text(x, y - 8, node.get(\"label\", node.get(\"id\", \"node\")), font_size=9, anchor=\"center\", bold=True, width=int(rx * 1.8))\n        if node.get(\"type\"):\n            api.draw_text(x, y + 6, node.get(\"type\"), font_size=7, anchor=\"center\", fill=\"#777777\")\n    report = props.get(\"validation_report\", [])\n    if report:\n        api.draw_text(10, h - 28, \"validation: \" + \"; \".join(map(str, report[-2:])), font_size=8, fill=\"#777777\", width=w - 20)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    nodes = props.setdefault(\"nodes\", [])\n    edges = props.setdefault(\"edges\", [])\n    w = int(widget.get(\"width\", 560))\n    h = int(widget.get(\"height\", 360))\n    if str(props.get(\"layout\", \"stored\")) == \"circular\" or any(\"x\" not in node or \"y\" not in node for node in nodes):\n        cx, cy = w / 2, h / 2 + 10\n        radius = min(w, h) / 2 - 60\n        for index, node in enumerate(nodes):\n            angle = 2 * math.pi * index / max(1, len(nodes))\n            node[\"x\"] = cx + math.cos(angle) * radius\n            node[\"y\"] = cy + math.sin(angle) * radius\n    ids = {node.get(\"id\") for node in nodes}\n    report = []\n    for edge in edges:\n        if edge.get(\"source\") not in ids:\n            report.append(f\"missing source {edge.get('source')}\")\n        if edge.get(\"target\") not in ids:\n            report.append(f\"missing target {edge.get('target')}\")\n    if not report:\n        report.append(\"all edge endpoints valid\")\n    props[\"validation_report\"] = report\n    props[\"validated_at\"] = datetime.datetime.now().replace(microsecond=0).isoformat()\n    api.log(\"Graph/category widget validated: \" + \"; \".join(report))\n",
    "description": "Typed node-arrow structures for dependency graphs, categories, commutative diagrams, state machines, implication graphs, and tensor-flow diagrams.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "line": {
    "kind": "line",
    "name": "Line",
    "width": 260,
    "height": 60,
    "properties": {
      "fill": "#111111",
      "stroke_width": 3,
      "arrow": "last",
      "label": "relation"
    },
    "properties_schema": {
      "fill": {
        "type": "string",
        "default": "#111111",
        "description": "",
        "schema_version": 1
      },
      "stroke_width": {
        "type": "integer",
        "default": 3,
        "description": "",
        "schema_version": 1
      },
      "arrow": {
        "type": "string",
        "default": "last",
        "description": "",
        "schema_version": 1
      },
      "label": {
        "type": "string",
        "default": "relation",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    fill = props.get(\"fill\", \"#111111\")\n    stroke_width = int(props.get(\"stroke_width\", 3))\n    arrow = props.get(\"arrow\", \"last\")\n    label = props.get(\"label\", \"\")\n    w = int(widget.get(\"width\", 260))\n    h = int(widget.get(\"height\", 60))\n    api.draw_line(0, h / 2, w, h / 2, fill=fill, width=stroke_width, arrow=arrow)\n    if label:\n        api.draw_text(8, 2, label, font_size=13, fill=fill)\n\n\ndef action(api, widget, page, session):\n    api.log(\"Line widget action executed.\")\n",
    "description": "Programmable line or arrow object.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "multiple_choice_quiz": {
    "kind": "multiple_choice_quiz",
    "name": "Multiple Choice Quiz",
    "width": 690,
    "height": 870,
    "properties": {
      "title": "Mathematics quiz",
      "subtitle": "Choose the best answer.",
      "questions": [
        {
          "question": "Which object represents a directed quantity?",
          "choices": [
            "Scalar",
            "Vector",
            "Set",
            "Sequence"
          ],
          "answer_index": 1,
          "explanation": "A vector has magnitude and direction."
        },
        {
          "question": "What is the identity element for addition?",
          "choices": [
            "0",
            "1",
            "-1",
            "x"
          ],
          "answer_index": 0,
          "explanation": "Adding zero leaves a number unchanged."
        }
      ],
      "source_questions": [],
      "shuffle_choices": false,
      "shuffle_questions": false,
      "seed": "",
      "min_choices": 2,
      "show_answers": false,
      "columns": 1,
      "semantic_role": "quiz"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Mathematics quiz",
        "description": "Quiz title.",
        "schema_version": 1
      },
      "subtitle": {
        "type": "string",
        "default": "Choose the best answer.",
        "description": "Optional subtitle.",
        "schema_version": 1
      },
      "questions": {
        "type": "array",
        "default": [],
        "description": "Question records with choices and answer_index.",
        "schema_version": 1
      },
      "source_questions": {
        "type": "array",
        "default": [],
        "description": "Original question records used when normalizing.",
        "schema_version": 1
      },
      "shuffle_choices": {
        "type": "boolean",
        "default": false,
        "description": "Shuffle choices when normalizing.",
        "schema_version": 1
      },
      "shuffle_questions": {
        "type": "boolean",
        "default": false,
        "description": "Shuffle question order when normalizing.",
        "schema_version": 1
      },
      "seed": {
        "type": "any",
        "default": "",
        "description": "Optional deterministic quiz shuffle seed.",
        "schema_version": 1
      },
      "min_choices": {
        "type": "integer",
        "default": 2,
        "min": 1,
        "max": 10,
        "description": "Minimum choices required for a question.",
        "schema_version": 1
      },
      "show_answers": {
        "type": "boolean",
        "default": false,
        "description": "Render answer marks and explanations.",
        "schema_version": 1
      },
      "columns": {
        "type": "integer",
        "default": 1,
        "min": 1,
        "max": 2,
        "description": "Question columns.",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "quiz",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _wrap(text, width):\n    words = str(text or \"\").split()\n    lines = []\n    current = \"\"\n    for word in words:\n        candidate = word if not current else current + \" \" + word\n        if len(candidate) > width and current:\n            lines.append(current)\n            current = word\n        else:\n            current = candidate\n    if current:\n        lines.append(current)\n    return lines or [\"\"]\n\n\ndef draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    w = int(widget.get(\"width\", 690))\n    h = int(widget.get(\"height\", 870))\n    questions = list(props.get(\"questions\", []))\n    columns = max(1, min(2, int(props.get(\"columns\", 1))))\n    show_answers = bool(props.get(\"show_answers\", False))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(18, 14, props.get(\"title\", \"Multiple choice quiz\"), font_size=20, bold=True, width=w - 36)\n    subtitle = str(props.get(\"subtitle\", \"\"))\n    if subtitle:\n        api.draw_text(18, 42, subtitle, font_size=11, fill=\"#555555\", width=w - 36)\n    col_w = (w - 42) / columns\n    y_starts = [76 for _ in range(columns)]\n    labels = \"ABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n    for index, question in enumerate(questions, start=1):\n        col = (index - 1) % columns\n        x = 18 + col * col_w\n        y = y_starts[col]\n        if y > h - 80:\n            api.draw_text(x, h - 34, f\"{len(questions) - index + 1} more question(s) continue beyond this widget.\", font_size=8, fill=\"#b00020\", width=col_w - 12)\n            break\n        qtext = question.get(\"question\", f\"Question {index}\") if isinstance(question, dict) else str(question)\n        answer_index = int(question.get(\"answer_index\", 0)) if isinstance(question, dict) else 0\n        choices = question.get(\"choices\", []) if isinstance(question, dict) else []\n        api.draw_text(x, y, f\"{index}.\", font_size=10, bold=True)\n        line_y = y\n        for line in _wrap(qtext, max(18, int((col_w - 34) / 6))):\n            api.draw_text(x + 22, line_y, line, font_size=10, bold=True, width=col_w - 34)\n            line_y += 14\n        line_y += 3\n        for choice_index, choice in enumerate(choices):\n            prefix = labels[choice_index] if choice_index < len(labels) else str(choice_index + 1)\n            marker = \"\"\n            fill = \"#111111\"\n            if show_answers and choice_index == answer_index:\n                marker = \" [answer]\"\n                fill = \"#0b63ce\"\n            choice_text = f\"{prefix}. {choice}{marker}\"\n            for line in _wrap(choice_text, max(18, int((col_w - 28) / 6))):\n                api.draw_text(x + 18, line_y, line, font_size=9, fill=fill, width=col_w - 28)\n                line_y += 13\n        if show_answers and isinstance(question, dict) and question.get(\"explanation\"):\n            line_y += 2\n            for line in _wrap(\"Explanation: \" + str(question.get(\"explanation\", \"\")), max(18, int((col_w - 28) / 6))):\n                api.draw_text(x + 18, line_y, line, font_size=8, fill=\"#555555\", width=col_w - 28)\n                line_y += 12\n        y_starts[col] = line_y + 12\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    source = props.get(\"source_questions\") or props.get(\"questions\", [])\n    props[\"questions\"] = normalize_quiz_questions(\n        source,\n        shuffle_choices=bool(props.get(\"shuffle_choices\", False)),\n        shuffle_questions=bool(props.get(\"shuffle_questions\", False)),\n        seed=props.get(\"seed\") or None,\n        min_choices=int(props.get(\"min_choices\", 2) or 2),\n    )\n    props[\"source_questions\"] = source\n    api.log(f\"Quiz normalized: {len(props.get('questions', []))} question(s).\")\n",
    "description": "Programmatically populated multiple-choice quiz widget with optional answer key rendering.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "page_configuration": {
    "kind": "page_configuration",
    "name": "Page Configuration",
    "width": 350,
    "height": 130,
    "properties": {
      "enabled": true,
      "scope": "page",
      "target_ids": [],
      "include_in_pdf": false,
      "page_updates": {},
      "set_defaults": false,
      "scale_widgets": false
    },
    "properties_schema": {
      "enabled": {
        "type": "boolean",
        "description": "Off makes Run Action a no-op.",
        "default": true,
        "schema_version": 1
      },
      "scope": {
        "type": "string",
        "choices": [
          "page",
          "session",
          "ids"
        ],
        "description": "page = containing page; session = all pages; ids = explicit target_ids.",
        "default": "page",
        "schema_version": 1
      },
      "target_ids": {
        "type": "array",
        "description": "Widget IDs or page IDs used when scope is ids.",
        "default": [],
        "schema_version": 1
      },
      "include_in_pdf": {
        "type": "boolean",
        "description": "Include the configuration card in PDF output.",
        "default": false,
        "schema_version": 1
      },
      "page_updates": {
        "type": "object",
        "description": "Page patch, e.g. paper A4, orientation landscape, background, grid.",
        "default": {},
        "schema_version": 1
      },
      "set_defaults": {
        "type": "boolean",
        "description": "Also use these settings for newly added pages.",
        "default": false,
        "schema_version": 1
      },
      "scale_widgets": {
        "type": "boolean",
        "description": "Scale widget positions and bounding boxes with page dimensions.",
        "default": false,
        "schema_version": 1
      }
    },
    "program": "\ndef draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    width, height = widget.get(\"width\", 350), widget.get(\"height\", 130)\n    enabled = props.get(\"enabled\", True)\n    api.draw_rectangle(0, 0, width, height, outline=\"#497791\", fill=\"#eef6fa\", width=1)\n    api.draw_text(12, 10, widget.get(\"name\", \"Configuration\"), font_size=16,\n                  fill=\"#183d52\", bold=True, width=max(30, width - 24))\n    status = \"Enabled\" if enabled else \"Disabled\"\n    scope = str(props.get(\"scope\", \"page\"))\n    if props.get(\"kind_filter\"):\n        scope += \" / \" + str(props[\"kind_filter\"])\n    api.draw_text(12, 42, status + \" | Targets: \" + scope, font_size=11,\n                  fill=\"#35596c\", width=max(30, width - 24))\n    api.draw_text(12, 70, \"Settings to edit; Run Action to apply.\\nSaved with session. PDF card is optional.\",\n                  font_size=11, fill=\"#35596c\", width=max(30, width - 24))\n\ndef action(api, widget, page, session):\n    return api.apply_configuration(widget[\"widget_id\"])\n",
    "description": "Reusable settings. Edit with Settings, then Run Action to apply. Never auto-applied.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "png_image": {
    "kind": "png_image",
    "name": "PNG Image",
    "width": 360,
    "height": 240,
    "properties": {
      "path": "",
      "data_base64": "",
      "fit": "contain",
      "anchor": "center",
      "padding": 8,
      "background": "",
      "border_color": "#dddddd",
      "border_width": 1
    },
    "properties_schema": {
      "path": {
        "type": "string",
        "description": "Linked .png path; relative to the saved session, or working directory before saving.",
        "default": "",
        "schema_version": 1
      },
      "data_base64": {
        "type": "string",
        "description": "Embedded PNG bytes encoded as base64. Takes precedence over path; clear to use a linked file.",
        "default": "",
        "schema_version": 1
      },
      "fit": {
        "type": "string",
        "choices": [
          "contain",
          "cover",
          "stretch"
        ],
        "description": "Contain preserves the whole image; cover crops to fill; stretch changes proportions.",
        "default": "contain",
        "schema_version": 1
      },
      "anchor": {
        "type": "string",
        "choices": [
          "nw",
          "n",
          "ne",
          "w",
          "center",
          "e",
          "sw",
          "s",
          "se"
        ],
        "description": "Image alignment and crop focus within its box.",
        "default": "center",
        "schema_version": 1
      },
      "padding": {
        "type": "integer",
        "min": 0,
        "description": "Inset in pixels, clamped to leave room for the image when resized.",
        "default": 8,
        "schema_version": 1
      },
      "background": {
        "type": "string",
        "description": "Background color; empty means transparent.",
        "default": "",
        "schema_version": 1
      },
      "border_color": {
        "type": "string",
        "description": "Border color; empty hides the border.",
        "default": "#dddddd",
        "schema_version": 1
      },
      "border_width": {
        "type": "integer",
        "min": 0,
        "description": "Border thickness in pixels; zero hides the border.",
        "default": 1,
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    w = max(1, int(widget.get(\"width\", 360)))\n    h = max(1, int(widget.get(\"height\", 240)))\n    padding = min(max(0, int(props.get(\"padding\", 8))), (min(w, h) - 1) // 2)\n    background = str(props.get(\"background\", \"\"))\n    if background:\n        api.draw_rectangle(0, 0, w, h, fill=background, outline=\"\", width=0)\n    path = str(props.get(\"path\", \"\"))\n    data = str(props.get(\"data_base64\", \"\"))\n    if path or data:\n        api.draw_image(padding, padding, path=path, width=w - 2 * padding, height=h - 2 * padding,\n                       fit=str(props.get(\"fit\", \"contain\")), anchor=str(props.get(\"anchor\", \"center\")),\n                       data_base64=data)\n    else:\n        api.draw_text(padding + 4, padding + 4,\n                      \"PNG Image\\nUse Widget > Replace Selected PNG Image, or set properties.path.\",\n                      font_size=12, fill=\"#777777\", width=max(1, w - 2 * padding - 8))\n    border = str(props.get(\"border_color\", \"#dddddd\"))\n    border_width = max(0, int(props.get(\"border_width\", 1)))\n    if border and border_width:\n        api.draw_rectangle(0, 0, w, h, fill=\"\", outline=border, width=border_width)\n\n\ndef action(api, widget, page, session):\n    api.log(\"PNG Image: use Widget > Replace Selected PNG Image to embed a file. \"\n            \"Set path and clear data_base64 to link a file. Configure fit (contain/cover/stretch), \"\n            \"anchor, padding, background, border_color and border_width in Properties JSON.\")\n",
    "description": "Configurable PNG image with transparency, fitting, alignment and framing. Use Widget > Add PNG Image to embed a file, or edit properties.path for a linked image. Pillow required; supports PDF export.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "rectangle": {
    "kind": "rectangle",
    "name": "Rectangle",
    "width": 220,
    "height": 120,
    "properties": {
      "outline": "#111111",
      "fill": "",
      "stroke_width": 2,
      "label": "set / region",
      "font_size": 16
    },
    "properties_schema": {
      "outline": {
        "type": "string",
        "default": "#111111",
        "description": "",
        "schema_version": 1
      },
      "fill": {
        "type": "string",
        "default": "",
        "description": "",
        "schema_version": 1
      },
      "stroke_width": {
        "type": "integer",
        "default": 2,
        "description": "",
        "schema_version": 1
      },
      "label": {
        "type": "string",
        "default": "set / region",
        "description": "",
        "schema_version": 1
      },
      "font_size": {
        "type": "integer",
        "default": 16,
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    outline = props.get(\"outline\", \"#111111\")\n    fill = props.get(\"fill\", \"\")\n    stroke_width = int(props.get(\"stroke_width\", 2))\n    label = props.get(\"label\", \"\")\n    font_size = int(props.get(\"font_size\", 16))\n    api.draw_rectangle(0, 0, widget.get(\"width\", 220), widget.get(\"height\", 120), outline=outline, fill=fill, width=stroke_width)\n    if label:\n        api.draw_text(10, 10, label, font_size=font_size, fill=outline, width=int(widget.get(\"width\", 220)) - 20)\n\n\ndef action(api, widget, page, session):\n    api.log(\"Rectangle widget action executed.\")\n",
    "description": "Programmable rectangle object.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "research_notebook": {
    "kind": "research_notebook",
    "name": "Research Notebook / Citation / Export Composition",
    "width": 600,
    "height": 420,
    "properties": {
      "title": "Research note",
      "author": "",
      "abstract": "A live A4 whiteboard page can be composed into a research document by classifying widgets as claims, proofs, computations, diagrams, figures, and notes.",
      "sections": [
        {
          "heading": "Definitions",
          "body": "Collect formal definition widgets here."
        },
        {
          "heading": "Results",
          "body": "Collect theorem and proof widgets here."
        },
        {
          "heading": "Computations",
          "body": "Collect symbolic, numerical, and tensor widgets here."
        }
      ],
      "numbered_equations": [],
      "figure_captions": [],
      "references": [],
      "source_links": [],
      "page_inventory": [],
      "export_order": [],
      "semantic_role": "document"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Research note",
        "description": "",
        "schema_version": 1
      },
      "author": {
        "type": "string",
        "default": "",
        "description": "",
        "schema_version": 1
      },
      "abstract": {
        "type": "string",
        "default": "A live A4 whiteboard page can be composed into a research document by classifying widgets as claims, proofs, computations, diagrams, figures, and notes.",
        "description": "",
        "schema_version": 1
      },
      "sections": {
        "type": "array",
        "default": [
          {
            "heading": "Definitions",
            "body": "Collect formal definition widgets here."
          },
          {
            "heading": "Results",
            "body": "Collect theorem and proof widgets here."
          },
          {
            "heading": "Computations",
            "body": "Collect symbolic, numerical, and tensor widgets here."
          }
        ],
        "description": "",
        "schema_version": 1
      },
      "numbered_equations": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "figure_captions": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "references": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "source_links": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "page_inventory": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "export_order": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "document",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    w = int(widget.get(\"width\", 600))\n    h = int(widget.get(\"height\", 420))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(16, 12, props.get(\"title\", \"Research notebook\"), font_size=18, bold=True, width=w - 32)\n    if props.get(\"author\"):\n        api.draw_text(16, 38, \"by \" + str(props.get(\"author\")), font_size=10, fill=\"#555555\")\n    y = 64\n    api.draw_text(16, y, \"Abstract\", font_size=12, bold=True)\n    y += 18\n    api.draw_text(24, y, props.get(\"abstract\", \"\"), font_size=9, width=w - 48)\n    y += 60\n    for section in props.get(\"sections\", [])[:5]:\n        api.draw_text(16, y, section.get(\"heading\", \"Section\"), font_size=12, bold=True)\n        y += 16\n        api.draw_text(24, y, section.get(\"body\", \"\"), font_size=9, width=w - 48)\n        y += 46\n        if y > h - 90:\n            break\n    refs = props.get(\"references\", [])\n    if refs:\n        api.draw_text(16, h - 64, \"References\", font_size=11, bold=True)\n        api.draw_text(24, h - 46, \"; \".join(map(str, refs[:4])), font_size=8, fill=\"#555555\", width=w - 48)\n    inv = props.get(\"page_inventory\", [])\n    if inv:\n        total_widgets = sum(len(item.get(\"widgets\", [])) for item in inv if isinstance(item, dict))\n        api.draw_text(16, h - 22, f\"inventory: {len(inv)} page(s), {total_widgets} widget record(s)\", font_size=8, fill=\"#777777\")\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    inventory = []\n    for p in session.get(\"pages\", []):\n        record = {\"page_id\": p.get(\"page_id\"), \"title\": p.get(\"title\"), \"widgets\": []}\n        for w in p.get(\"widgets\", []):\n            wprops = w.get(\"properties\", {}) if isinstance(w.get(\"properties\", {}), dict) else {}\n            record[\"widgets\"].append({\n                \"widget_id\": w.get(\"widget_id\"),\n                \"name\": w.get(\"name\"),\n                \"kind\": w.get(\"kind\"),\n                \"semantic_role\": wprops.get(\"semantic_role\", \"object\"),\n                \"visible\": w.get(\"visible\", True),\n            })\n        inventory.append(record)\n    props[\"page_inventory\"] = inventory\n    props[\"indexed_at\"] = datetime.datetime.now().replace(microsecond=0).isoformat()\n    api.log(f\"Research notebook indexed {len(inventory)} page(s).\")\n",
    "description": "Document-ready title blocks, abstracts, sections, equation numbers, captions, references, metadata, and page-order export settings.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "symbolic_algebra": {
    "kind": "symbolic_algebra",
    "name": "Symbolic Algebra and Assumption Engine",
    "width": 560,
    "height": 340,
    "properties": {
      "source_expression": "(x**2 - 1)/(x - 1)",
      "variables": [
        "x"
      ],
      "assumptions": {
        "x": {
          "real": true
        }
      },
      "operation": "simplify",
      "substitutions": {},
      "differentiate_by": "x",
      "integrate_by": "x",
      "limit": {
        "variable": "x",
        "point": "1",
        "direction": "+"
      },
      "series": {
        "variable": "x",
        "point": "0",
        "order": 6
      },
      "result_forms": {},
      "transformation_history": [],
      "notes": "Run the widget action to compute the selected symbolic operation.",
      "semantic_role": "computation"
    },
    "properties_schema": {
      "source_expression": {
        "type": "string",
        "default": "(x**2 - 1)/(x - 1)",
        "description": "",
        "schema_version": 1
      },
      "variables": {
        "type": "array",
        "default": [
          "x"
        ],
        "description": "",
        "schema_version": 1
      },
      "assumptions": {
        "type": "object",
        "default": {
          "x": {
            "real": true
          }
        },
        "description": "",
        "schema_version": 1
      },
      "operation": {
        "type": "string",
        "default": "simplify",
        "description": "",
        "schema_version": 1
      },
      "substitutions": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "differentiate_by": {
        "type": "string",
        "default": "x",
        "description": "",
        "schema_version": 1
      },
      "integrate_by": {
        "type": "string",
        "default": "x",
        "description": "",
        "schema_version": 1
      },
      "limit": {
        "type": "object",
        "default": {
          "variable": "x",
          "point": "1",
          "direction": "+"
        },
        "description": "",
        "schema_version": 1
      },
      "series": {
        "type": "object",
        "default": {
          "variable": "x",
          "point": "0",
          "order": 6
        },
        "description": "",
        "schema_version": 1
      },
      "result_forms": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "transformation_history": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "notes": {
        "type": "string",
        "default": "Run the widget action to compute the selected symbolic operation.",
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "computation",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _props(widget):\n    p = widget.setdefault(\"properties\", {})\n    p.setdefault(\"source_expression\", \"x**2\")\n    p.setdefault(\"variables\", [\"x\"])\n    p.setdefault(\"assumptions\", {})\n    p.setdefault(\"operation\", \"simplify\")\n    p.setdefault(\"result_forms\", {})\n    p.setdefault(\"transformation_history\", [])\n    return p\n\n\ndef draw(api, widget, page, session):\n    p = _props(widget)\n    w = int(widget.get(\"width\", 560))\n    h = int(widget.get(\"height\", 340))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_rectangle(0, 0, w, 36, outline=\"#111111\", fill=\"#f4f4f4\", width=1)\n    api.draw_text(10, 9, \"Symbolic Algebra and Assumption Engine\", font_size=14, bold=True)\n    y = 50\n    api.draw_text(12, y, \"source\", font_size=10, bold=True)\n    api.draw_text(90, y, p.get(\"source_expression\", \"\"), font_size=11, width=w - 105)\n    y += 30\n    api.draw_text(12, y, \"operation\", font_size=10, bold=True)\n    api.draw_text(90, y, p.get(\"operation\", \"simplify\"), font_size=11)\n    y += 24\n    api.draw_text(12, y, \"variables\", font_size=10, bold=True)\n    api.draw_text(90, y, \", \".join(map(str, p.get(\"variables\", []))), font_size=10, width=w - 105)\n    y += 24\n    api.draw_text(12, y, \"assumptions\", font_size=10, bold=True)\n    api.draw_text(90, y, json.dumps(p.get(\"assumptions\", {}), ensure_ascii=False), font_size=8, width=w - 105)\n    y += 34\n    result = p.get(\"result_forms\", {}) if isinstance(p.get(\"result_forms\", {}), dict) else {}\n    api.draw_rectangle(12, y, w - 12, min(h - 78, y + 88), outline=\"#dddddd\", fill=\"#fbfbfb\", width=1)\n    api.draw_text(20, y + 8, \"result\", font_size=10, bold=True)\n    api.draw_text(82, y + 8, result.get(\"result\", \"Run action to compute.\"), font_size=11, width=w - 100)\n    if result.get(\"latex\"):\n        api.draw_text(82, y + 36, \"LaTeX: \" + result.get(\"latex\", \"\"), font_size=8, fill=\"#555555\", width=w - 100)\n    y = h - 62\n    history = p.get(\"transformation_history\", [])[-3:]\n    api.draw_text(12, y, \"history\", font_size=10, bold=True)\n    y += 14\n    for item in history:\n        api.draw_text(20, y, f\"• {item.get('operation', '')} → {item.get('result', '')}\", font_size=8, fill=\"#555555\", width=w - 30)\n        y += 12\n\n\ndef action(api, widget, page, session):\n    p = _props(widget)\n    timestamp = datetime.datetime.now().replace(microsecond=0).isoformat()\n    try:\n        import sympy as sp\n    except Exception as exc:\n        p[\"result_forms\"] = {\"operation\": p.get(\"operation\", \"simplify\"), \"result\": \"SymPy is not installed.\", \"error\": str(exc)}\n        api.log(\"SymPy unavailable. Install sympy for symbolic computation.\")\n        return\n    variables = p.get(\"variables\", [\"x\"])\n    assumptions = p.get(\"assumptions\", {}) if isinstance(p.get(\"assumptions\", {}), dict) else {}\n    local = {}\n    for name in variables:\n        name = str(name)\n        kwargs = assumptions.get(name, {}) if isinstance(assumptions.get(name, {}), dict) else {}\n        local[name] = sp.symbols(name, **kwargs)\n    source = str(p.get(\"source_expression\", \"0\"))\n    operation = str(p.get(\"operation\", \"simplify\")).lower()\n    expr = sp.sympify(source, locals=local)\n    result = expr\n    if operation == \"simplify\":\n        result = sp.simplify(expr)\n    elif operation == \"expand\":\n        result = sp.expand(expr)\n    elif operation == \"factor\":\n        result = sp.factor(expr)\n    elif operation in {\"differentiate\", \"derivative\", \"diff\"}:\n        var = local.get(str(p.get(\"differentiate_by\", variables[0] if variables else \"x\")))\n        result = sp.diff(expr, var)\n    elif operation in {\"integrate\", \"integral\"}:\n        var = local.get(str(p.get(\"integrate_by\", variables[0] if variables else \"x\")))\n        result = sp.integrate(expr, var)\n    elif operation == \"limit\":\n        lim = p.get(\"limit\", {}) if isinstance(p.get(\"limit\", {}), dict) else {}\n        var = local.get(str(lim.get(\"variable\", variables[0] if variables else \"x\")))\n        point = sp.sympify(str(lim.get(\"point\", \"0\")), locals=local)\n        direction = str(lim.get(\"direction\", \"+\"))\n        result = sp.limit(expr, var, point, dir=direction)\n    elif operation == \"series\":\n        ser = p.get(\"series\", {}) if isinstance(p.get(\"series\", {}), dict) else {}\n        var = local.get(str(ser.get(\"variable\", variables[0] if variables else \"x\")))\n        point = sp.sympify(str(ser.get(\"point\", \"0\")), locals=local)\n        order = int(ser.get(\"order\", 6))\n        result = sp.series(expr, var, point, order)\n    elif operation == \"substitute\":\n        substitutions = p.get(\"substitutions\", {}) if isinstance(p.get(\"substitutions\", {}), dict) else {}\n        sub_pairs = {local.get(str(k), sp.Symbol(str(k))): sp.sympify(str(v), locals=local) for k, v in substitutions.items()}\n        result = expr.subs(sub_pairs)\n    elif operation == \"solve\":\n        result = sp.solve(expr, list(local.values()))\n    else:\n        result = sp.simplify(expr)\n    forms = {\"operation\": operation, \"source\": source, \"result\": str(result), \"latex\": sp.latex(result), \"computed_at\": timestamp}\n    p[\"result_forms\"] = forms\n    history = p.setdefault(\"transformation_history\", [])\n    history.append({\"operation\": operation, \"source\": source, \"result\": str(result), \"computed_at\": timestamp})\n    p[\"transformation_history\"] = history[-50:]\n    widget[\"modified_at\"] = timestamp\n    api.log(f\"Symbolic operation computed: {operation} -> {result}\")\n",
    "description": "SymPy-backed symbolic manipulation with graceful degradation when SymPy is not installed.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "table": {
    "kind": "table",
    "name": "Mathematical Table",
    "width": 410,
    "height": 260,
    "properties": {
      "rows": 5,
      "cols": 5,
      "cell_text": "i,j",
      "title": "operation table"
    },
    "properties_schema": {
      "rows": {
        "type": "integer",
        "default": 5,
        "description": "",
        "schema_version": 1
      },
      "cols": {
        "type": "integer",
        "default": 5,
        "description": "",
        "schema_version": 1
      },
      "cell_text": {
        "type": "string",
        "default": "i,j",
        "description": "",
        "schema_version": 1
      },
      "title": {
        "type": "string",
        "default": "operation table",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    rows = max(1, int(props.get(\"rows\", 5)))\n    cols = max(1, int(props.get(\"cols\", 5)))\n    title = props.get(\"title\", \"operation table\")\n    w = int(widget.get(\"width\", 410))\n    h = int(widget.get(\"height\", 260))\n    title_h = 28\n    cell_w = w / cols\n    cell_h = (h - title_h) / rows\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"\")\n    api.draw_text(8, 5, title, font_size=14, fill=\"#111111\")\n    for r in range(rows + 1):\n        y = title_h + r * cell_h\n        api.draw_line(0, y, w, y, fill=\"#aaaaaa\", width=1)\n    for c in range(cols + 1):\n        x = c * cell_w\n        api.draw_line(x, title_h, x, h, fill=\"#aaaaaa\", width=1)\n    for r in range(rows):\n        for c in range(cols):\n            value = props.get(\"cell_text\", \"i,j\")\n            if value == \"i,j\":\n                text = f\"{r},{c}\"\n            elif value == \"sum\":\n                text = str(r + c)\n            elif value == \"product\":\n                text = str(r * c)\n            else:\n                text = str(value)\n            api.draw_text(c * cell_w + 5, title_h + r * cell_h + 4, text, font_size=10, fill=\"#111111\")\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    props[\"cell_text\"] = props.get(\"cell_text\", \"i,j\")\n    api.log(\"Table widget action checked cell_text. Try i,j, sum, or product.\")\n",
    "description": "Programmable grid/table widget.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "tensor_matrix_operator_lab": {
    "kind": "tensor_matrix_operator_lab",
    "name": "Tensor / Matrix / Table / Operator Laboratory",
    "width": 600,
    "height": 380,
    "properties": {
      "title": "Modulo operator table",
      "mode": "cayley",
      "rows": 6,
      "cols": 6,
      "entries": [
        [
          1,
          0
        ],
        [
          0,
          1
        ]
      ],
      "modulus": 6,
      "operation": "addition",
      "row_labels": [],
      "col_labels": [],
      "computed_table": [],
      "computed_properties": {},
      "history": [],
      "semantic_role": "computation"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Modulo operator table",
        "description": "",
        "schema_version": 1
      },
      "mode": {
        "type": "string",
        "default": "cayley",
        "description": "",
        "schema_version": 1
      },
      "rows": {
        "type": "integer",
        "default": 6,
        "description": "",
        "schema_version": 1
      },
      "cols": {
        "type": "integer",
        "default": 6,
        "description": "",
        "schema_version": 1
      },
      "entries": {
        "type": "array",
        "default": [
          [
            1,
            0
          ],
          [
            0,
            1
          ]
        ],
        "description": "",
        "schema_version": 1
      },
      "modulus": {
        "type": "integer",
        "default": 6,
        "description": "",
        "schema_version": 1
      },
      "operation": {
        "type": "string",
        "default": "addition",
        "description": "",
        "schema_version": 1
      },
      "row_labels": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "col_labels": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "computed_table": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "computed_properties": {
        "type": "object",
        "default": {},
        "description": "",
        "schema_version": 1
      },
      "history": {
        "type": "array",
        "default": [],
        "description": "",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "computation",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _cayley(modulus, operation):\n    values = list(range(int(modulus)))\n    table = []\n    for a in values:\n        row = []\n        for b in values:\n            if operation in {\"multiplication\", \"multiply\", \"mul\", \"*\"}:\n                row.append((a * b) % modulus)\n            elif operation in {\"subtraction\", \"subtract\", \"-\"}:\n                row.append((a - b) % modulus)\n            else:\n                row.append((a + b) % modulus)\n        table.append(row)\n    return values, values, table\n\n\ndef draw(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    w = int(widget.get(\"width\", 600))\n    h = int(widget.get(\"height\", 380))\n    api.draw_rectangle(0, 0, w, h, outline=\"#111111\", fill=\"#ffffff\", width=2)\n    api.draw_text(10, 8, props.get(\"title\", \"Tensor / matrix / operator lab\"), font_size=14, bold=True)\n    mode = str(props.get(\"mode\", \"matrix\"))\n    api.draw_text(10, 30, f\"mode: {mode}   operation: {props.get('operation', '')}\", font_size=9, fill=\"#555555\")\n    if mode == \"cayley\":\n        rows = props.get(\"row_labels\") or list(range(int(props.get(\"modulus\", 6))))\n        cols = props.get(\"col_labels\") or list(range(int(props.get(\"modulus\", 6))))\n        table = props.get(\"computed_table\") or _cayley(int(props.get(\"modulus\", 6)), str(props.get(\"operation\", \"addition\")))[2]\n    else:\n        table = props.get(\"entries\", [[1, 0], [0, 1]])\n        rows = props.get(\"row_labels\") or list(range(len(table)))\n        cols = props.get(\"col_labels\") or list(range(len(table[0]) if table else 0))\n    table = table or [[\"\"]]\n    nrows = len(table)\n    ncols = max(1, max(len(row) for row in table))\n    left, top = 40, 60\n    cell_w = min(70, max(28, (w - 80) / (ncols + 1)))\n    cell_h = min(34, max(20, (h - 130) / (nrows + 1)))\n    api.draw_rectangle(left, top, left + cell_w * (ncols + 1), top + cell_h * (nrows + 1), outline=\"#aaaaaa\", fill=\"\", width=1)\n    for r in range(nrows + 2):\n        y = top + r * cell_h\n        api.draw_line(left, y, left + cell_w * (ncols + 1), y, fill=\"#dddddd\", width=1)\n    for c in range(ncols + 2):\n        x = left + c * cell_w\n        api.draw_line(x, top, x, top + cell_h * (nrows + 1), fill=\"#dddddd\", width=1)\n    for c in range(ncols):\n        api.draw_text(left + (c + 1) * cell_w + 5, top + 5, str(cols[c] if c < len(cols) else c), font_size=8, bold=True)\n    for r, row in enumerate(table):\n        api.draw_text(left + 5, top + (r + 1) * cell_h + 5, str(rows[r] if r < len(rows) else r), font_size=8, bold=True)\n        for c in range(ncols):\n            value = row[c] if c < len(row) else \"\"\n            api.draw_text(left + (c + 1) * cell_w + 5, top + (r + 1) * cell_h + 5, str(value), font_size=8)\n    computed = props.get(\"computed_properties\", {})\n    api.draw_text(10, h - 48, \"computed: \" + json.dumps(computed, ensure_ascii=False), font_size=8, fill=\"#555555\", width=w - 20)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    mode = str(props.get(\"mode\", \"matrix\")).lower()\n    computed = {}\n    if mode == \"cayley\":\n        modulus = int(props.get(\"modulus\", 6))\n        rows, cols, table = _cayley(modulus, str(props.get(\"operation\", \"addition\")))\n        props[\"row_labels\"] = rows\n        props[\"col_labels\"] = cols\n        props[\"computed_table\"] = table\n        computed = {\"modulus\": modulus, \"closed\": all(0 <= int(v) < modulus for row in table for v in row), \"size\": [len(table), len(table[0]) if table else 0]}\n    else:\n        entries = props.get(\"entries\", [[1, 0], [0, 1]])\n        try:\n            import sympy as sp\n            matrix = sp.Matrix(entries)\n            computed = {\"shape\": [matrix.rows, matrix.cols], \"rank\": int(matrix.rank())}\n            if matrix.rows == matrix.cols:\n                computed[\"determinant\"] = str(matrix.det())\n                computed[\"eigenvalues\"] = {str(k): int(v) for k, v in matrix.eigenvals().items()}\n        except Exception as exc:\n            computed = {\"shape\": [len(entries), len(entries[0]) if entries else 0], \"note\": \"Install sympy for determinant, rank, and eigenvalues.\", \"error\": str(exc)}\n    props[\"computed_properties\"] = computed\n    props.setdefault(\"history\", []).append({\"mode\": mode, \"computed\": computed, \"computed_at\": datetime.datetime.now().replace(microsecond=0).isoformat()})\n    props[\"history\"] = props[\"history\"][-50:]\n    api.log(\"Tensor/matrix/operator lab computed: \" + json.dumps(computed, ensure_ascii=False))\n",
    "description": "Matrices, tensors, basis objects, transformations, multiplication tables, Cayley tables, truth tables, tensor-index tables, and operator compositions.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "text": {
    "kind": "text",
    "name": "Text",
    "width": 330,
    "height": 70,
    "properties": {
      "text": "Mathematics whiteboard",
      "font_size": 24,
      "fill": "#111111",
      "anchor": "nw"
    },
    "properties_schema": {
      "text": {
        "type": "string",
        "default": "Mathematics whiteboard",
        "description": "",
        "schema_version": 1
      },
      "font_size": {
        "type": "integer",
        "default": 24,
        "description": "",
        "schema_version": 1
      },
      "fill": {
        "type": "string",
        "default": "#111111",
        "description": "",
        "schema_version": 1
      },
      "anchor": {
        "type": "string",
        "default": "nw",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    text = props.get(\"text\", \"Text\")\n    font_size = int(props.get(\"font_size\", 24))\n    fill = props.get(\"fill\", \"#111111\")\n    anchor = props.get(\"anchor\", \"nw\")\n    api.draw_text(0, 0, text, font_size=font_size, fill=fill, anchor=anchor, width=int(widget.get(\"width\", 300)))\n\n\ndef action(api, widget, page, session):\n    api.log(\"Text widget action executed. Edit properties.text to change the object.\")\n",
    "description": "Programmable text object.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "widget_configuration": {
    "kind": "widget_configuration",
    "name": "Widget Configuration",
    "width": 350,
    "height": 130,
    "properties": {
      "enabled": true,
      "scope": "page",
      "target_ids": [],
      "include_in_pdf": false,
      "kind_filter": "",
      "include_locked": false,
      "only_existing": true,
      "property_updates": {},
      "record_updates": {}
    },
    "properties_schema": {
      "enabled": {
        "type": "boolean",
        "description": "Off makes Run Action a no-op.",
        "default": true,
        "schema_version": 1
      },
      "scope": {
        "type": "string",
        "choices": [
          "page",
          "session",
          "ids"
        ],
        "description": "page = containing page; session = all pages; ids = explicit target_ids.",
        "default": "page",
        "schema_version": 1
      },
      "target_ids": {
        "type": "array",
        "description": "Widget IDs or page IDs used when scope is ids.",
        "default": [],
        "schema_version": 1
      },
      "include_in_pdf": {
        "type": "boolean",
        "description": "Include the configuration card in PDF output.",
        "default": false,
        "schema_version": 1
      },
      "kind_filter": {
        "type": "string",
        "description": "Optional exact widget kind; blank matches all kinds.",
        "default": "",
        "schema_version": 1
      },
      "include_locked": {
        "type": "boolean",
        "description": "Allow updates to locked widgets.",
        "default": false,
        "schema_version": 1
      },
      "only_existing": {
        "type": "boolean",
        "description": "Only update properties already present or declared by each target.",
        "default": true,
        "schema_version": 1
      },
      "property_updates": {
        "type": "object",
        "description": "Property patch. Nested objects merge; arrays replace.",
        "default": {},
        "schema_version": 1
      },
      "record_updates": {
        "type": "object",
        "description": "Optional name, x, y, width, height, z, visible, locked, or program patch.",
        "default": {},
        "schema_version": 1
      }
    },
    "program": "\ndef draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    width, height = widget.get(\"width\", 350), widget.get(\"height\", 130)\n    enabled = props.get(\"enabled\", True)\n    api.draw_rectangle(0, 0, width, height, outline=\"#497791\", fill=\"#eef6fa\", width=1)\n    api.draw_text(12, 10, widget.get(\"name\", \"Configuration\"), font_size=16,\n                  fill=\"#183d52\", bold=True, width=max(30, width - 24))\n    status = \"Enabled\" if enabled else \"Disabled\"\n    scope = str(props.get(\"scope\", \"page\"))\n    if props.get(\"kind_filter\"):\n        scope += \" / \" + str(props[\"kind_filter\"])\n    api.draw_text(12, 42, status + \" | Targets: \" + scope, font_size=11,\n                  fill=\"#35596c\", width=max(30, width - 24))\n    api.draw_text(12, 70, \"Settings to edit; Run Action to apply.\\nSaved with session. PDF card is optional.\",\n                  font_size=11, fill=\"#35596c\", width=max(30, width - 24))\n\ndef action(api, widget, page, session):\n    return api.apply_configuration(widget[\"widget_id\"])\n",
    "description": "Reusable settings. Edit with Settings, then Run Action to apply. Never auto-applied.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  },
  "wordsearch": {
    "kind": "wordsearch",
    "name": "Word Search Puzzle",
    "width": 694,
    "height": 1010,
    "properties": {
      "title": "Algebra word search",
      "subtitle": "Find each term in the grid.",
      "grid": [
        "VECTORSMATH",
        "ALGEBRAPRO",
        "NUMBERLINE",
        "MATRIXGRAPH",
        "PROOFAXIOM",
        "DOMAINRANGE",
        "ANGLECURVE",
        "LOGICSPACE",
        "TENSORLIMIT",
        "SERIESROOT",
        "FUNCTIONSET"
      ],
      "grid_size": 11,
      "words": [
        "ALGEBRA",
        "AXIOM",
        "DOMAIN",
        "FUNCTION",
        "GRAPH",
        "LIMIT",
        "MATRIX",
        "PROOF",
        "VECTOR"
      ],
      "display_words": {},
      "source_words": [
        "algebra",
        "matrix",
        "vector",
        "proof",
        "axiom",
        "function",
        "domain",
        "range"
      ],
      "word_positions": {},
      "skipped_words": [],
      "directions": [
        "H-R",
        "H-L",
        "V-D",
        "V-U",
        "D-R",
        "D-L",
        "U-R",
        "U-L"
      ],
      "seed": "",
      "max_grid_size": 40,
      "max_attempts": 16,
      "filler_alphabet": "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      "auto_generate": true,
      "placement_mode": "intelligent",
      "generation": {},
      "show_word_bank": true,
      "show_solution": false,
      "style_source": "style.css",
      "background_fill": "#ffffff",
      "body_font_family": "Helvetica",
      "body_font_size": 12,
      "body_fill": "#333333",
      "header_align": "center",
      "header_border_fill": "#f0f0f0",
      "header_border_width": 2,
      "header_padding_bottom": 10,
      "header_margin_bottom": 20,
      "title_font_size": 12,
      "title_fill": "#111111",
      "subtitle_font_size": 11,
      "subtitle_fill": "#666666",
      "grid_fill": "#ffffff",
      "grid_border_fill": "#cccccc",
      "grid_border_width": 1,
      "grid_inner_lines": false,
      "grid_margin_bottom": 15,
      "grid_letter_font_family": "monospace",
      "grid_letter_font_size": 14,
      "grid_letter_fill": "#000000",
      "word_list_margin_top": 20,
      "word_list_columns": 4,
      "word_list_column_gap": 25,
      "word_list_font_size": 8,
      "word_list_fill": "#000000",
      "word_list_padding_bottom": 4,
      "word_list_uppercase": true,
      "show_word_list_label": false,
      "solution_highlight_fill": "#e0e0e0",
      "solution_letter_font_size": 6,
      "solution_compact_letters": false,
      "semantic_role": "puzzle"
    },
    "properties_schema": {
      "title": {
        "type": "string",
        "default": "Algebra word search",
        "description": "Puzzle title.",
        "schema_version": 1
      },
      "subtitle": {
        "type": "string",
        "default": "Find each term in the grid.",
        "description": "Optional subtitle.",
        "schema_version": 1
      },
      "grid": {
        "type": "array",
        "default": [],
        "description": "Rows of uppercase grid letters.",
        "schema_version": 1
      },
      "grid_size": {
        "type": "integer",
        "default": 11,
        "min": 4,
        "max": 40,
        "description": "Square grid size.",
        "schema_version": 1
      },
      "words": {
        "type": "array",
        "default": [],
        "description": "Word-bank entries.",
        "schema_version": 1
      },
      "display_words": {
        "type": "object",
        "default": {},
        "description": "Display labels keyed by normalized word.",
        "schema_version": 1
      },
      "source_words": {
        "type": "array",
        "default": [],
        "description": "Original source words used when regenerating.",
        "schema_version": 1
      },
      "word_positions": {
        "type": "object",
        "default": {},
        "description": "Solution coordinates keyed by word.",
        "schema_version": 1
      },
      "skipped_words": {
        "type": "array",
        "default": [],
        "description": "Words that could not be placed.",
        "schema_version": 1
      },
      "directions": {
        "type": "array",
        "default": [
          "H-R",
          "H-L",
          "V-D",
          "V-U",
          "D-R",
          "D-L",
          "U-R",
          "U-L"
        ],
        "description": "Allowed placement directions.",
        "schema_version": 1
      },
      "seed": {
        "type": "any",
        "default": "",
        "description": "Optional deterministic generation seed.",
        "schema_version": 1
      },
      "max_grid_size": {
        "type": "integer",
        "default": 40,
        "min": 4,
        "max": 80,
        "description": "Largest grid size to try when regenerating.",
        "schema_version": 1
      },
      "max_attempts": {
        "type": "integer",
        "default": 16,
        "min": 1,
        "max": 500,
        "description": "Placement attempts per grid size.",
        "schema_version": 1
      },
      "filler_alphabet": {
        "type": "string",
        "default": "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        "description": "Characters used to fill empty cells.",
        "schema_version": 1
      },
      "auto_generate": {
        "type": "boolean",
        "default": true,
        "description": "Automatically place words and intelligently fill letters from source_words.",
        "schema_version": 1
      },
      "placement_mode": {
        "type": "string",
        "default": "intelligent",
        "choices": [
          "intelligent"
        ],
        "description": "Wordsearch letter placement strategy. Wordsearch grids always use intelligent fill.",
        "schema_version": 1
      },
      "generation": {
        "type": "object",
        "default": {},
        "description": "Generation metadata.",
        "schema_version": 1
      },
      "show_word_bank": {
        "type": "boolean",
        "default": true,
        "description": "Render the word bank.",
        "schema_version": 1
      },
      "show_solution": {
        "type": "boolean",
        "default": false,
        "description": "Render solution cells.",
        "schema_version": 1
      },
      "style_source": {
        "type": "string",
        "default": "style.css",
        "description": "Named source of the default visual styling.",
        "schema_version": 1
      },
      "background_fill": {
        "type": "string",
        "default": "#ffffff",
        "description": "Widget/page background fill.",
        "schema_version": 1
      },
      "body_font_family": {
        "type": "string",
        "default": "Helvetica",
        "description": "Base font family matching the CSS body rule.",
        "schema_version": 1
      },
      "body_font_size": {
        "type": "integer",
        "default": 12,
        "min": 1,
        "max": 96,
        "description": "Base font size in points/pixels for body text.",
        "schema_version": 1
      },
      "body_fill": {
        "type": "string",
        "default": "#333333",
        "description": "Base text colour matching the CSS body rule.",
        "schema_version": 1
      },
      "header_align": {
        "type": "string",
        "default": "center",
        "choices": [
          "center",
          "left"
        ],
        "description": "Header text alignment.",
        "schema_version": 1
      },
      "header_border_fill": {
        "type": "string",
        "default": "#f0f0f0",
        "description": "Header bottom border colour.",
        "schema_version": 1
      },
      "header_border_width": {
        "type": "integer",
        "default": 2,
        "min": 0,
        "max": 12,
        "description": "Header bottom border width.",
        "schema_version": 1
      },
      "header_padding_bottom": {
        "type": "integer",
        "default": 10,
        "min": 0,
        "max": 80,
        "description": "Space below heading text before the header border.",
        "schema_version": 1
      },
      "header_margin_bottom": {
        "type": "integer",
        "default": 20,
        "min": 0,
        "max": 120,
        "description": "Space below the header before the grid.",
        "schema_version": 1
      },
      "title_font_size": {
        "type": "integer",
        "default": 12,
        "min": 1,
        "max": 96,
        "description": "h1 title size from the CSS.",
        "schema_version": 1
      },
      "title_fill": {
        "type": "string",
        "default": "#111111",
        "description": "h1 title colour from the CSS.",
        "schema_version": 1
      },
      "subtitle_font_size": {
        "type": "integer",
        "default": 11,
        "min": 1,
        "max": 96,
        "description": "h2 subtitle size from the CSS.",
        "schema_version": 1
      },
      "subtitle_fill": {
        "type": "string",
        "default": "#666666",
        "description": "h2 subtitle colour from the CSS.",
        "schema_version": 1
      },
      "grid_fill": {
        "type": "string",
        "default": "#ffffff",
        "description": "Word-search square background.",
        "schema_version": 1
      },
      "grid_border_fill": {
        "type": "string",
        "default": "#cccccc",
        "description": "Word-search square border colour.",
        "schema_version": 1
      },
      "grid_border_width": {
        "type": "integer",
        "default": 1,
        "min": 0,
        "max": 12,
        "description": "Word-search square border width.",
        "schema_version": 1
      },
      "grid_inner_lines": {
        "type": "boolean",
        "default": false,
        "description": "Draw inner grid lines. The CSS default keeps them invisible.",
        "schema_version": 1
      },
      "grid_margin_bottom": {
        "type": "integer",
        "default": 15,
        "min": 0,
        "max": 120,
        "description": "Space between the grid and the word list.",
        "schema_version": 1
      },
      "grid_letter_font_family": {
        "type": "string",
        "default": "monospace",
        "description": "Grid-letter font family from the CSS.",
        "schema_version": 1
      },
      "grid_letter_font_size": {
        "type": "integer",
        "default": 14,
        "min": 1,
        "max": 96,
        "description": "Grid-letter font size from the CSS.",
        "schema_version": 1
      },
      "grid_letter_fill": {
        "type": "string",
        "default": "#000000",
        "description": "Grid-letter colour from the CSS.",
        "schema_version": 1
      },
      "word_list_margin_top": {
        "type": "integer",
        "default": 20,
        "min": 0,
        "max": 120,
        "description": "Word-list top margin.",
        "schema_version": 1
      },
      "word_list_columns": {
        "type": "integer",
        "default": 4,
        "min": 1,
        "max": 8,
        "description": "Word-list column count from the CSS.",
        "schema_version": 1
      },
      "word_list_column_gap": {
        "type": "integer",
        "default": 25,
        "min": 0,
        "max": 120,
        "description": "Word-list column gap from the CSS.",
        "schema_version": 1
      },
      "word_list_font_size": {
        "type": "integer",
        "default": 8,
        "min": 1,
        "max": 96,
        "description": "Word-list item font size from the CSS.",
        "schema_version": 1
      },
      "word_list_fill": {
        "type": "string",
        "default": "#000000",
        "description": "Word-list item colour from the CSS.",
        "schema_version": 1
      },
      "word_list_padding_bottom": {
        "type": "integer",
        "default": 4,
        "min": 0,
        "max": 80,
        "description": "Space after each word-list item.",
        "schema_version": 1
      },
      "word_list_uppercase": {
        "type": "boolean",
        "default": true,
        "description": "Render word-list items in uppercase.",
        "schema_version": 1
      },
      "show_word_list_label": {
        "type": "boolean",
        "default": false,
        "description": "Show a Word bank label above the word list.",
        "schema_version": 1
      },
      "solution_highlight_fill": {
        "type": "string",
        "default": "#e0e0e0",
        "description": "Solution cell highlight background from the CSS.",
        "schema_version": 1
      },
      "solution_letter_font_size": {
        "type": "integer",
        "default": 6,
        "min": 1,
        "max": 96,
        "description": "Compact solution-letter size from the CSS.",
        "schema_version": 1
      },
      "solution_compact_letters": {
        "type": "boolean",
        "default": false,
        "description": "Use compact 6pt solution lettering. Useful for four-up solution pages.",
        "schema_version": 1
      },
      "semantic_role": {
        "type": "string",
        "default": "puzzle",
        "description": "",
        "schema_version": 1
      }
    },
    "program": "def _rows(props):\n    grid = props.get(\"grid\", [])\n    rows = []\n    for row in grid:\n        if isinstance(row, str):\n            rows.append(list(row.strip()))\n        elif isinstance(row, list):\n            rows.append([str(cell or \" \")[:1].upper() for cell in row])\n    return rows\n\n\ndef _int(props, name, default, low=None, high=None):\n    try:\n        value = int(float(props.get(name, default)))\n    except Exception:\n        value = int(default)\n    if low is not None:\n        value = max(int(low), value)\n    if high is not None:\n        value = min(int(high), value)\n    return value\n\n\ndef _bool(props, name, default=False):\n    value = props.get(name, default)\n    if isinstance(value, str):\n        return value.strip().lower() in {\"1\", \"true\", \"yes\", \"on\"}\n    return bool(value)\n\n\ndef _text(props, name, default=\"\"):\n    value = props.get(name, default)\n    return default if value is None else str(value)\n\n\ndef _column_words(words, columns):\n    words = [str(word) for word in words if str(word).strip()]\n    columns = max(1, int(columns or 1))\n    per_column = max(1, (len(words) + columns - 1) // columns)\n    return [words[index:index + per_column] for index in range(0, len(words), per_column)] or [[]]\n\n\ndef _has_blank_grid(props):\n    rows = _rows(props)\n    size = max(1, int(props.get(\"grid_size\") or len(rows) or 1))\n    if not rows:\n        return True\n    for row in range(size):\n        if row >= len(rows):\n            return True\n        for col in range(size):\n            if col >= len(rows[row]) or not str(rows[row][col]).strip():\n                return True\n    return False\n\n\ndef _regenerate(props):\n    source = props.get(\"source_words\") or props.get(\"words\", [])\n    data = build_wordsearch_data(\n        source,\n        size=int(props.get(\"grid_size\", 20) or 20),\n        seed=props.get(\"seed\") or None,\n        max_size=int(props.get(\"max_grid_size\", 40) or 40),\n        directions=props.get(\"directions\", None),\n        max_attempts=int(props.get(\"max_attempts\", 16) or 16),\n        filler_alphabet=str(props.get(\"filler_alphabet\", \"ABCDEFGHIJKLMNOPQRSTUVWXYZ\")),\n    )\n    for key, value in data.items():\n        props[key] = value\n    props[\"auto_generate\"] = True\n    props[\"placement_mode\"] = \"intelligent\"\n    return data\n\n\ndef _draw_header(api, props, w):\n    body_font = _text(props, \"body_font_family\", \"Helvetica\")\n    title_size = _int(props, \"title_font_size\", 12, 1, 96)\n    subtitle_size = _int(props, \"subtitle_font_size\", 11, 1, 96)\n    title = _text(props, \"title\", \"Word search\")\n    subtitle = _text(props, \"subtitle\", \"\")\n    align = _text(props, \"header_align\", \"center\").lower()\n    if align == \"left\":\n        x = 0\n        anchor = \"nw\"\n    else:\n        x = w / 2\n        anchor = \"n\"\n    y = 0\n    api.draw_text(x, y, title, font_size=title_size, fill=_text(props, \"title_fill\", \"#111111\"), anchor=anchor, font_family=body_font, bold=True, width=w)\n    y += title_size + 4\n    if subtitle:\n        api.draw_text(x, y, subtitle, font_size=subtitle_size, fill=_text(props, \"subtitle_fill\", \"#666666\"), anchor=anchor, font_family=body_font, bold=False, width=w)\n        y += subtitle_size + 4\n    y += _int(props, \"header_padding_bottom\", 10, 0, 80)\n    border_width = _int(props, \"header_border_width\", 2, 0, 12)\n    if border_width:\n        api.draw_line(0, y, w, y, fill=_text(props, \"header_border_fill\", \"#f0f0f0\"), width=border_width)\n    return y + _int(props, \"header_margin_bottom\", 20, 0, 120)\n\n\ndef _draw_solution_highlights(api, props, gx, gy, cell):\n    highlight = _text(props, \"solution_highlight_fill\", \"#e0e0e0\")\n    seen = set()\n    for positions in props.get(\"word_positions\", {}).values():\n        if not isinstance(positions, list):\n            continue\n        for position in positions:\n            try:\n                row = int(position[0])\n                col = int(position[1])\n            except Exception:\n                continue\n            key = (row, col)\n            if key in seen:\n                continue\n            seen.add(key)\n            inset = max(1, cell * 0.06)\n            api.draw_rectangle(\n                gx + col * cell + inset,\n                gy + row * cell + inset,\n                gx + (col + 1) * cell - inset,\n                gy + (row + 1) * cell - inset,\n                outline=\"\",\n                fill=highlight,\n                width=0,\n            )\n\n\ndef on_create(api, widget, page, session):\n    _regenerate(widget.setdefault(\"properties\", {}))\n\n\ndef validate(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    if props.get(\"auto_generate\", True) or _has_blank_grid(props):\n        _regenerate(props)\n    props[\"placement_mode\"] = \"intelligent\"\n    return True\n\n\ndef draw(api, widget, page, session):\n    props = widget.get(\"properties\", {})\n    w = int(widget.get(\"width\", 694))\n    h = int(widget.get(\"height\", 1010))\n    rows = _rows(props)\n    size = max(1, int(props.get(\"grid_size\") or len(rows) or 1))\n    if rows:\n        size = max(size, len(rows), max(len(row) for row in rows))\n\n    api.draw_rectangle(0, 0, w, h, outline=\"\", fill=_text(props, \"background_fill\", \"#ffffff\"), width=0)\n    grid_top = _draw_header(api, props, w)\n\n    bottom_reserved = 0\n    if props.get(\"show_word_bank\", True):\n        display_words = props.get(\"display_words\", {}) if isinstance(props.get(\"display_words\", {}), dict) else {}\n        bank_words = [display_words.get(str(word), str(word)) for word in props.get(\"words\", [])]\n        columns = _int(props, \"word_list_columns\", 4, 1, 8)\n        lines_per_column = max(1, (len(bank_words) + columns - 1) // columns)\n        word_font_size = _int(props, \"word_list_font_size\", 8, 1, 96)\n        word_padding = _int(props, \"word_list_padding_bottom\", 4, 0, 80)\n        bottom_reserved = lines_per_column * (word_font_size + word_padding + 2)\n        if _bool(props, \"show_word_list_label\", False):\n            bottom_reserved += word_font_size + 10\n        bottom_reserved += _int(props, \"grid_margin_bottom\", 15, 0, 120) + _int(props, \"word_list_margin_top\", 20, 0, 120)\n\n    available_w = max(16, w)\n    available_h = max(16, h - grid_top - bottom_reserved)\n    grid_w = min(available_w, available_h)\n    cell = max(4, grid_w / size)\n    grid_w = cell * size\n    gx = (w - grid_w) / 2\n    gy = grid_top\n\n    api.draw_rectangle(gx, gy, gx + grid_w, gy + grid_w, outline=_text(props, \"grid_border_fill\", \"#cccccc\"), fill=_text(props, \"grid_fill\", \"#ffffff\"), width=_int(props, \"grid_border_width\", 1, 0, 12))\n\n    if _bool(props, \"grid_inner_lines\", False):\n        for i in range(size + 1):\n            p = i * cell\n            api.draw_line(gx + p, gy, gx + p, gy + grid_w, fill=\"#d0d0d0\", width=1)\n            api.draw_line(gx, gy + p, gx + grid_w, gy + p, fill=\"#d0d0d0\", width=1)\n\n    if props.get(\"show_solution\", False):\n        _draw_solution_highlights(api, props, gx, gy, cell)\n\n    letter_font_size = _int(props, \"grid_letter_font_size\", 14, 1, 96)\n    if props.get(\"show_solution\", False) and _bool(props, \"solution_compact_letters\", False):\n        letter_font_size = _int(props, \"solution_letter_font_size\", 6, 1, 96)\n    for r in range(size):\n        row = rows[r] if r < len(rows) else []\n        for c in range(size):\n            ch = row[c] if c < len(row) else \"\"\n            api.draw_text(\n                gx + c * cell + cell / 2,\n                gy + r * cell + cell / 2 - letter_font_size * 0.45,\n                ch,\n                font_size=letter_font_size,\n                fill=_text(props, \"grid_letter_fill\", \"#000000\"),\n                anchor=\"center\",\n                font_family=_text(props, \"grid_letter_font_family\", \"monospace\"),\n            )\n\n    if props.get(\"show_word_bank\", True):\n        y = gy + grid_w + _int(props, \"grid_margin_bottom\", 15, 0, 120) + _int(props, \"word_list_margin_top\", 20, 0, 120)\n        display_words = props.get(\"display_words\", {}) if isinstance(props.get(\"display_words\", {}), dict) else {}\n        bank_words = [display_words.get(str(word), str(word)) for word in props.get(\"words\", [])]\n        if _bool(props, \"word_list_uppercase\", True):\n            bank_words = [str(word).upper() for word in bank_words]\n        columns = _int(props, \"word_list_columns\", 4, 1, 8)\n        column_gap = _int(props, \"word_list_column_gap\", 25, 0, 120)\n        side_pad = 0\n        column_width = max(8, (w - side_pad * 2 - column_gap * (columns - 1)) / columns)\n        word_font_size = _int(props, \"word_list_font_size\", 8, 1, 96)\n        word_padding = _int(props, \"word_list_padding_bottom\", 4, 0, 80)\n        body_font = _text(props, \"body_font_family\", \"Helvetica\")\n        if _bool(props, \"show_word_list_label\", False):\n            api.draw_text(w / 2, y, \"Word bank\", font_size=word_font_size, fill=_text(props, \"body_fill\", \"#333333\"), anchor=\"n\", font_family=body_font, bold=True)\n            y += word_font_size + 10\n        for col_index, column in enumerate(_column_words(bank_words, columns)[:columns]):\n            x = side_pad + col_index * (column_width + column_gap)\n            yy = y\n            for word in column:\n                api.draw_text(x + column_width / 2, yy, word, font_size=word_font_size, fill=_text(props, \"word_list_fill\", \"#000000\"), anchor=\"n\", font_family=body_font, width=int(column_width))\n                yy += word_font_size + word_padding + 2\n        skipped = props.get(\"skipped_words\", [])\n        if skipped:\n            api.draw_text(0, h - 24, \"Unplaced: \" + \", \".join(map(str, skipped)), font_size=8, fill=\"#b00020\", width=w)\n\n\ndef action(api, widget, page, session):\n    props = widget.setdefault(\"properties\", {})\n    _regenerate(props)\n    api.log(f\"Word search regenerated: {len(props.get('word_positions', {}))}/{len(props.get('words', []))} word(s) placed.\")\n",
    "description": "Programmatically populated word-search puzzle widget with grid, word bank, and optional solution overlay.",
    "source": {
      "kind": "builtin",
      "label": "builtin"
    },
    "template_version": 1,
    "schema_version": 1
  }
};
export const PAPER_SIZES = {
  "A3": [
    297,
    420
  ],
  "A4": [
    210,
    297
  ],
  "A5": [
    148,
    210
  ],
  "A6": [
    105,
    148
  ],
  "Letter": [
    215.9,
    279.4
  ],
  "Legal": [
    215.9,
    355.6
  ],
  "Tabloid": [
    279.4,
    431.8
  ]
};
export const DEFAULT_PAGE = {
  "paper": "A4",
  "orientation": "portrait",
  "width_mm": 210,
  "height_mm": 297,
  "dpi": 96,
  "width_px": 794,
  "height_px": 1123,
  "background": "#ffffff",
  "grid": {
    "enabled": false,
    "spacing": 24,
    "fill": "#eeeeee"
  }
};
export const DEFAULT_EXPORT = {
  "pdf": {
    "title": "",
    "author": "",
    "page_range": "all",
    "include_grid": true,
    "include_page_titles": false,
    "include_widget_bounds": false,
    "include_metadata": true,
    "exclude_hidden_widgets": true,
    "one_file_per_page": false,
    "native_vector_first": true,
    "image_fallback": false,
    "warning_log": true
  }
};
