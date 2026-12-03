"""Regression checks for reusable configuration controls.

Run with ``py -3.14 -m unittest discover -s PDF_out -p test_pdf_widget_matrix_v3_config.py``.
"""

import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest


MODULE_PATH = Path(__file__).with_name("pdf-widget-matrix-v3.py")
SPEC = importlib.util.spec_from_file_location("pdf_widget_matrix_v3_test_subject", MODULE_PATH)
APP = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = APP
SPEC.loader.exec_module(APP)


class ConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.kernel = APP.WhiteboardKernel()

    def text(self, **properties):
        return self.kernel.create_widget("text", overrides={"properties": properties})

    def config(self, **properties):
        return self.kernel.create_widget("widget_configuration", overrides={"properties": properties})

    def plugin(self, program="", **schema):
        self.kernel.upsert_template({
            "kind": "test:configurable", "name": "Test plugin", "width": 100, "height": 80,
            "properties": {"size": 5, "style": {"fill": "black", "width": 1}},
            "properties_schema": {
                "size": {"type": "integer", "min": 1, "max": 20, "default": 5},
                "style": {"type": "object", "default": {"fill": "black", "width": 1}},
                **schema,
            },
            "program": program,
        })
        return self.kernel.create_widget("test:configurable")

    def test_selective_nested_patch_preserves_each_widget_content(self):
        first = self.text(text="First", style={"fill": "red", "nested": {"padding": 3, "align": "left"}})
        second = self.text(text="Second", style={"fill": "blue", "nested": {"padding": 9, "align": "right"}})
        patch = {"font_size": 31, "style": {"nested": {"padding": 12}}, "absent": "skip"}
        changed = self.kernel.configure_widgets([first["widget_id"], second["widget_id"]], property_updates=patch)
        self.assertEqual(len(changed), 2)
        for widget, content, fill, align in [(first, "First", "red", "left"), (second, "Second", "blue", "right")]:
            self.assertEqual(widget["properties"]["text"], content)
            self.assertEqual(widget["properties"]["font_size"], 31)
            self.assertEqual(widget["properties"]["style"], {"fill": fill, "nested": {"padding": 12, "align": align}})
            self.assertNotIn("absent", widget["properties"])
        patch["style"]["nested"]["padding"] = 99
        self.assertEqual(first["properties"]["style"]["nested"]["padding"], 12)

    def test_can_opt_in_to_new_properties_and_unchanged_apply_is_noop(self):
        widget = self.text()
        self.kernel.configure_widgets([widget["widget_id"]], {"custom": {"items": [1, 2]}}, only_existing=False)
        self.assertEqual(widget["properties"]["custom"], {"items": [1, 2]})
        self.kernel.dirty = False
        before = copy.deepcopy(self.kernel.session)
        changed = self.kernel.configure_widgets([widget["widget_id"]], {"custom": {"items": [1, 2]}}, only_existing=False)
        self.assertEqual(changed, [])
        self.assertEqual(self.kernel.session, before)
        self.assertFalse(self.kernel.dirty)

    def test_submitted_code_and_shared_style_are_independent_properties(self):
        try:
            ui = APP.WhiteboardApp()
        except APP.tk.TclError as exc:
            self.skipTest(f"Tk display unavailable: {exc}")
        self.addCleanup(ui.destroy)
        ui.withdraw()
        self.kernel = ui.kernel
        first = self.kernel.create_widget("code-block")
        second = self.kernel.create_widget("code-block", overrides={"properties": {"code": 'print("two")'}})
        style = {"text_fill": "#203558", "gutter_fill": "#edd686", "background": "#fff6dd"}
        config = self.config(scope="page", kind_filter="code-block", property_updates=style)

        ui.refresh_all(select_widget_id=first["widget_id"])
        editor = ui.begin_code_edit(first["widget_id"])
        source = '  chars = "[{}]<>\\\\~"  \n\tprint(chars)\n'
        editor.delete("1.0", "end")
        editor.insert("1.0", source)
        ui.submit_code_edit()
        self.assertEqual(self.kernel.apply_configuration(config["widget_id"])["widgets"], 2)
        self.assertEqual(first["properties"]["code"], source)
        self.assertEqual(second["properties"]["code"], 'print("two")')

        editor = ui.begin_code_edit(first["widget_id"])
        editor.insert("end-1c", "# next line")
        ui.submit_code_edit()
        self.assertEqual(first["properties"]["code"], source + "# next line")
        for widget in (first, second):
            for key, value in style.items():
                self.assertEqual(widget["properties"][key], value)

    def test_plugin_schema_failure_is_atomic_and_preserves_references(self):
        plain = self.text(size=5)
        plugin = self.plugin()
        original_page = self.kernel.current_page()
        before = copy.deepcopy(self.kernel.session)
        self.kernel.dirty = False
        with self.assertRaises(ValueError):
            self.kernel.configure_widgets([plain["widget_id"], plugin["widget_id"]], {"size": 99})
        self.assertEqual(self.kernel.session, before)
        self.assertIs(self.kernel.get_widget(plain["widget_id"]), plain)
        self.assertIs(self.kernel.current_page(), original_page)
        self.assertFalse(self.kernel.dirty)

    def test_invalid_typed_values_are_rejected(self):
        widget = self.plugin()
        for value in ["bad", float("nan"), float("inf")]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.kernel.configure_widgets([widget["widget_id"]], {"size": value})
        for invalid in [{"widget_id": "replace"}, {"width": -1}]:
            with self.subTest(record_updates=invalid), self.assertRaises(ValueError):
                self.kernel.configure_widgets([widget["widget_id"]], record_updates=invalid)

    def test_lifecycle_failure_does_not_leak_session_changes(self):
        program = """
def validate(api, widget, page, session):
    if widget['properties']['size'] > 10:
        session['title'] = 'leaked mutation'
        page['title'] = 'leaked page mutation'
        return 'Rejected by plugin'
"""
        widget = self.plugin(program)
        before = copy.deepcopy(self.kernel.session)
        self.kernel.dirty = False
        with self.assertRaises(ValueError):
            self.kernel.configure_widgets([widget["widget_id"]], {"size": 11})
        self.assertEqual(self.kernel.session, before)
        self.assertFalse(self.kernel.dirty)

    def test_successful_validation_keeps_target_changes_only(self):
        program = """
def validate(api, widget, page, session):
    widget['properties']['normalized'] = widget['properties']['size'] * 2
    session['title'] = 'unrelated write'
    page['title'] = 'unrelated write'
    return True
"""
        widget = self.plugin(program)
        old_title = self.kernel.session["title"]
        old_page_title = self.kernel.current_page()["title"]
        self.kernel.configure_widgets([widget["widget_id"]], {"size": 8})
        self.assertEqual(widget["properties"]["normalized"], 16)
        self.assertEqual(self.kernel.session["title"], old_title)
        self.assertEqual(self.kernel.current_page()["title"], old_page_title)

    def test_resize_hook_runs_for_configured_dimensions(self):
        program = """
def on_resize(api, widget, page, session):
    widget['properties']['resized_to'] = [widget['width'], widget['height']]
def validate(api, widget, page, session):
    return True
"""
        widget = self.plugin(program)
        self.kernel.configure_widgets([widget["widget_id"]], record_updates={"width": 240, "height": 160})
        self.assertEqual(widget["properties"]["resized_to"], [240, 160])
        self.assertIs(self.kernel.get_widget(widget["widget_id"]), widget)

    def test_puzzle_validation_regenerates_content_from_configuration(self):
        wordsearch = self.kernel.create_widget("wordsearch")
        self.kernel.configure_widgets([wordsearch["widget_id"]], {"source_words": ["TIGER"], "seed": "config-test"})
        self.assertEqual(wordsearch["properties"]["words"], ["TIGER"])
        self.assertEqual(set(wordsearch["properties"]["word_positions"]), {"TIGER"})
        self.assertEqual(wordsearch["properties"]["generation"]["word_count"], 1)
        crossword = self.kernel.create_widget("crossword")
        self.kernel.configure_widgets([crossword["widget_id"]], {"source_entries": [{"word": "TIGER", "clue": "Striped cat"}], "seed": "config-test"})
        self.assertEqual(crossword["properties"]["generation"]["entry_count"], 1)
        self.assertEqual([entry["word"] for entry in crossword["properties"]["entries"]], ["TIGER"])

    def test_page_scope_uses_control_owner_and_excludes_locked_and_controls(self):
        first_page = self.kernel.current_page()
        first = self.text(text="owner page")
        locked = self.text()
        locked["locked"] = True
        config = self.config(scope="page", property_updates={"font_size": 33})
        other_config = self.config()
        page_config = self.kernel.create_widget("page_configuration")
        self.kernel.add_page("Elsewhere")
        other = self.text(text="other page")
        self.assertNotEqual(self.kernel.current_page_id, first_page["page_id"])
        targets = self.kernel.configuration_targets(config["widget_id"])
        self.assertEqual([target["widget_id"] for target in targets], [first["widget_id"]])
        config["properties"]["include_locked"] = True
        self.assertEqual({target["widget_id"] for target in self.kernel.configuration_targets(config["widget_id"])}, {first["widget_id"], locked["widget_id"]})
        config["properties"].update(scope="session", include_locked=False)
        self.assertEqual({target["widget_id"] for target in self.kernel.configuration_targets(config["widget_id"])}, {first["widget_id"], other["widget_id"]})
        self.assertNotIn(other_config["widget_id"], [t["widget_id"] for t in targets])
        self.assertNotIn(page_config["widget_id"], [t["widget_id"] for t in targets])

    def test_explicit_targets_and_kind_filter(self):
        text = self.text()
        formula = self.kernel.create_widget("formula")
        config = self.config(scope="ids", target_ids=[text["widget_id"], formula["widget_id"], "deleted-widget"], kind_filter="text")
        targets = self.kernel.configuration_targets(config["widget_id"])
        self.assertEqual([target["widget_id"] for target in targets], [text["widget_id"]])

    def test_disabled_configuration_leaves_targets_unchanged(self):
        target = self.text(font_size=14)
        config = self.config(enabled=False, property_updates={"font_size": 40})
        self.kernel.dirty = False
        before = copy.deepcopy(self.kernel.session)
        result = self.kernel.apply_configuration(config["widget_id"])
        self.assertEqual(result["widgets"], 0)
        self.assertEqual(target["properties"]["font_size"], 14)
        self.assertEqual(self.kernel.session, before)
        self.assertFalse(self.kernel.dirty)

    def test_persistent_configuration_requires_explicit_apply_after_reload(self):
        target = self.text(font_size=14)
        config = self.config(scope="ids", target_ids=[target["widget_id"]], property_updates={"font_size": 40})
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp) / "configuration.json")
            self.kernel.save(path)
            loaded = APP.WhiteboardKernel()
            loaded.load(path)
        loaded_target = loaded.get_widget(target["widget_id"])
        self.assertEqual(loaded_target["properties"]["font_size"], 14)
        self.assertEqual(loaded.get_widget(config["widget_id"])["properties"]["target_ids"], [target["widget_id"]])
        result = loaded.apply_configuration(config["widget_id"])
        self.assertEqual(result["widgets"], 1)
        self.assertEqual(loaded_target["properties"]["font_size"], 40)

    def test_legacy_registry_load_backfills_new_configuration_types(self):
        legacy = copy.deepcopy(self.kernel.session)
        legacy["widget_templates"].pop("widget_configuration", None)
        legacy["widget_templates"].pop("page_configuration", None)
        legacy["widget_templates"]["text"]["properties"]["font_size"] = 29
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "legacy.json"
            path.write_text(json.dumps(legacy), encoding="utf-8")
            self.kernel.load(str(path))
        self.assertIn("widget_configuration", self.kernel.registry.templates)
        self.assertIn("page_configuration", self.kernel.registry.templates)
        self.assertEqual(self.kernel.registry.get("text").properties["font_size"], 29)

    def test_duplicate_page_remaps_local_configuration_references(self):
        original = self.kernel.current_page()
        local = self.text()
        external_page = self.kernel.add_page("External")
        external = self.text()
        self.kernel.current_page_id = original["page_id"]
        config = self.config(scope="ids", target_ids=[local["widget_id"], external["widget_id"]])
        page_config = self.kernel.create_widget("page_configuration", overrides={"properties": {
            "scope": "ids", "target_ids": [original["page_id"], external_page["page_id"]],
        }})
        duplicate = self.kernel.duplicate_page(original["page_id"])
        copied = {widget["kind"]: widget for widget in duplicate["widgets"]}
        self.assertEqual(copied["widget_configuration"]["properties"]["target_ids"], [copied["text"]["widget_id"], external["widget_id"]])
        self.assertEqual(copied["page_configuration"]["properties"]["target_ids"], [duplicate["page_id"], external_page["page_id"]])
        self.assertEqual(config["properties"]["target_ids"], [local["widget_id"], external["widget_id"]])
        self.assertEqual(page_config["properties"]["target_ids"], [original["page_id"], external_page["page_id"]])

    def test_pdf_render_does_not_apply_configuration(self):
        try:
            import reportlab  # noqa: F401
        except ImportError:
            self.skipTest("ReportLab unavailable in this Python runtime")
        target = self.text(font_size=14)
        self.config(property_updates={"font_size": 40})
        before = copy.deepcopy(target)
        with tempfile.TemporaryDirectory() as tmp:
            result = self.kernel.export_pdf(str(Path(tmp) / "manual-only.pdf"))
            self.assertTrue(Path(result["paths"][0]).is_file())
            self.assertEqual(result["warnings"], [])
        self.assertEqual(target, before)

    def test_every_builtin_supports_common_record_configuration(self):
        for kind in list(self.kernel.registry.templates):
            if kind in {"widget_configuration", "page_configuration"}:
                continue
            with self.subTest(kind=kind):
                widget = self.kernel.create_widget(kind)
                changed = self.kernel.configure_widgets([widget["widget_id"]], record_updates={"locked": True})
                self.assertEqual(len(changed), 1)
                self.assertTrue(widget["locked"])


if __name__ == "__main__":
    unittest.main()
