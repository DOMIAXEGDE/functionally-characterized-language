"""Regression coverage for shared page layout and reusable page settings."""
import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock


SOURCE = Path(__file__).with_name("pdf-widget-matrix-v3.py")
spec = importlib.util.spec_from_file_location("pdf_widget_matrix_v3_pages", SOURCE)
app = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = app
spec.loader.exec_module(app)


class PageConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.kernel = app.WhiteboardKernel()
        self.page = self.kernel.current_page()
        self.page_id = self.page["page_id"]

    def test_paper_orientation_and_dpi_preserve_physical_pdf_size(self):
        self.kernel.configure_pages([self.page_id], {"paper": "Letter", "orientation": "landscape", "dpi": 150})
        self.assertEqual((self.page["width_mm"], self.page["height_mm"]), (279.4, 215.9))
        self.assertEqual((self.page["width_px"], self.page["height_px"]), (1650, 1275))
        self.assertEqual(self.kernel._pdf_page_size(self.page), (792, 612))
        self.kernel.configure_pages([self.page_id], {"dpi": 300})
        self.assertEqual((self.page["width_px"], self.page["height_px"]), (3300, 2550))
        self.assertEqual(self.kernel._pdf_page_size(self.page), (792, 612))

    def test_advanced_full_json_orientation_change_recomputes_pixels(self):
        updates = copy.deepcopy(self.page)
        updates["orientation"] = "landscape"
        self.kernel.configure_pages([self.page_id], updates)
        self.assertEqual((self.page["width_mm"], self.page["height_mm"]), (297, 210))
        self.assertEqual((self.page["width_px"], self.page["height_px"]), (1123, 794))

    def test_custom_mm_and_pixel_only_changes(self):
        self.kernel.configure_pages([self.page_id], {"paper": "Custom", "width_mm": 254, "height_mm": 127})
        self.assertEqual(self.page["orientation"], "landscape")
        self.assertEqual((self.page["width_px"], self.page["height_px"]), (960, 480))
        self.kernel.configure_pages([self.page_id], {"width_px": 480})
        self.assertEqual(self.page["width_mm"], 127)
        self.assertEqual(self.page["paper"], "Custom")

    def test_conflicting_units_invalid_values_and_missing_targets_are_atomic(self):
        other = self.kernel.add_page("Second")
        for patch in ({"width_mm": 254, "width_px": 700}, {"dpi": 0}, {"dpi": 96.5},
                      {"width_mm": float("nan")}, {"height_mm": -5},
                      {"grid": {"spacing": 0}}, {"grid": {"enabled": "false"}},
                      {"orientation": "sideways"}, {"paper": "unknown"}):
            with self.subTest(patch=patch):
                before = copy.deepcopy(self.kernel.session)
                with self.assertRaises(ValueError):
                    self.kernel.configure_pages(None, patch, set_defaults=True)
                self.assertEqual(self.kernel.session, before)
        before = copy.deepcopy(self.kernel.session)
        with self.assertRaises(KeyError):
            self.kernel.configure_pages([self.page_id, "missing"], {"background": "red"})
        self.assertEqual(self.kernel.session, before)
        self.assertEqual(other["title"], "Second")

    def test_batch_background_grid_merge_and_reserved_fields(self):
        self.kernel.add_page("Second")
        widget = self.kernel.create_widget("text", page_id=self.page_id)
        self.kernel.configure_pages(None, {"background": "ivory", "grid": {"enabled": True},
                                           "page_id": "wrong", "widgets": []})
        self.assertIs(self.page["widgets"][0], widget)
        self.assertEqual([p["title"] for p in self.kernel.list_pages()], ["Page 1", "Second"])
        for page in self.kernel.list_pages():
            self.assertEqual(page["background"], "ivory")
            self.assertEqual(page["grid"], {"enabled": True, "spacing": 24, "fill": "#eeeeee"})
            self.assertNotEqual(page["page_id"], "wrong")

    def test_defaults_persist_for_new_pages_and_reset_to_initial_layout(self):
        self.kernel.configure_pages([], {"paper": "A5", "orientation": "landscape", "background": "ivory",
                                          "grid": {"enabled": True, "spacing": 32}}, set_defaults=True)
        self.assertEqual(self.page["paper"], "A4")
        with tempfile.TemporaryDirectory() as directory:
            path = str(Path(directory) / "book.json")
            self.kernel.save(path)
            loaded = app.WhiteboardKernel()
            loaded.load(path)
            page = loaded.add_page("New")
            self.assertEqual((page["width_mm"], page["height_mm"]), (210, 148))
            self.assertEqual(page["grid"]["spacing"], 32)
            self.assertEqual(page["background"], "ivory")
            loaded.reset()
            self.assertEqual(loaded.current_page()["paper"], "A4")
            self.assertEqual(loaded.add_page()["orientation"], "portrait")

    def test_legacy_landscape_page_load_keeps_physical_orientation(self):
        legacy = copy.deepcopy(self.kernel.session)
        page = legacy["pages"][0]
        page.pop("paper")
        page.pop("orientation")
        page.update(width_mm=297, height_mm=210, width_px=1123, height_px=794)
        validated = self.kernel.validate_session(legacy)["pages"][0]
        self.assertEqual(validated["orientation"], "landscape")
        self.assertEqual((validated["width_px"], validated["height_px"]), (1123, 794))

    def test_scaling_is_opt_in_and_executes_resize_hook(self):
        widget = self.kernel.create_widget("text", x=100, y=200, overrides={"width": 200, "height": 100,
            "program": "def on_resize(api, widget, page, session):\n    widget['properties']['resized'] = True\n"})
        self.kernel.configure_pages([self.page_id], {"dpi": 192})
        self.assertEqual(widget["width"], 200)
        self.kernel.configure_pages([self.page_id], {"dpi": 96}, scale_widgets=True)
        self.assertEqual((widget["x"], widget["y"], widget["width"], widget["height"]), (50, 100, 100, 50))
        self.assertTrue(widget["properties"]["resized"])

    def test_failed_scale_hook_rolls_back_every_page_and_defaults(self):
        self.kernel.add_page("Second")
        self.kernel.create_widget("text", page_id=self.page_id)
        self.kernel.create_widget("text", overrides={"program":
            "def on_resize(api, widget, page, session):\n    raise ValueError('reject resize')\n"})
        before = copy.deepcopy(self.kernel.session)
        self.kernel.dirty = False
        with self.assertRaisesRegex(ValueError, "reject resize"):
            self.kernel.configure_pages(None, {"dpi": 192}, set_defaults=True, scale_widgets=True)
        self.assertEqual(self.kernel.session, before)
        self.assertFalse(self.kernel.dirty)

    def test_submitted_code_survives_page_scaling_and_the_copy_is_independent(self):
        ui = app.WhiteboardApp()
        self.addCleanup(ui.destroy)
        ui.withdraw()
        kernel = ui.kernel
        page = kernel.current_page()
        widget = kernel.create_widget("code-block", x=50, y=40)
        source = '  if char in {"\\\\", "\\""}:\n\treturn char  \n'
        ui.refresh_all(select_widget_id=widget["widget_id"])
        editor = ui.begin_code_edit(widget["widget_id"])
        editor.delete("1.0", "end")
        editor.insert("1.0", source)
        ui.submit_code_edit()

        old_width = widget["width"]
        kernel.configure_pages([page["page_id"]], {"dpi": 192}, scale_widgets=True)
        duplicate = kernel.duplicate_page(page["page_id"])
        copied_widget = duplicate["widgets"][0]
        self.assertGreater(copied_widget["width"], old_width)
        self.assertNotEqual(copied_widget["widget_id"], widget["widget_id"])
        self.assertEqual(copied_widget["properties"]["code"], source)

        ui.refresh_all(select_widget_id=copied_widget["widget_id"])
        editor = ui.begin_code_edit(copied_widget["widget_id"])
        editor.insert("end-1c", "# copy")
        ui.submit_code_edit()
        self.assertEqual(copied_widget["properties"]["code"], source + "# copy")
        self.assertEqual(widget["properties"]["code"], source)

    def test_generator_configuration_uses_shared_validation(self):
        generator = app.PageGeneratorAPI(self.kernel)
        self.assertIs(generator.configure_page(paper="A3", orientation="landscape"), self.page)
        self.assertEqual((self.page["width_mm"], self.page["height_mm"]), (420, 297))
        with self.assertRaises(ValueError):
            generator.configure_page(dpi=-1)

    def test_empty_and_unchanged_settings_do_not_dirty_the_session(self):
        before = copy.deepcopy(self.kernel.session)
        self.kernel.dirty = False
        self.assertEqual(self.kernel.configure_pages(None, {}, set_defaults=True), [])
        self.assertEqual(self.kernel.configure_pages(None, {"dpi": 96}, set_defaults=True), [])
        self.assertEqual(self.kernel.configure_pages(None, {"widgets": [], "page_id": "ignored"}), [])
        self.assertEqual(self.kernel.session, before)
        self.assertFalse(self.kernel.dirty)

    def test_scaled_hooks_cannot_change_other_records_or_the_registry(self):
        other = self.kernel.add_page("Second")
        untouched = self.kernel.create_widget("text", page_id=other["page_id"])
        before_other = copy.deepcopy(other)
        widget = self.kernel.create_widget("text", page_id=self.page_id, overrides={"program":
            "def on_resize(api, widget, page, session):\n"
            "    session['pages'][-1]['widgets'][0]['name'] = 'wrong'\n"
            "    page['width_mm'] = -10\n"
            "    page['page_id'] = 'wrong'\n"
            "    api.kernel.registry.templates.clear()\n"
            "    widget['properties']['resized'] = True\n"})
        self.kernel.configure_pages([self.page_id], {"dpi": 192}, scale_widgets=True)
        self.assertEqual(other, before_other)
        self.assertNotEqual(untouched["name"], "wrong")
        self.assertEqual(self.page["page_id"], self.page_id)
        self.assertEqual(self.page["width_mm"], 210)
        self.assertIn("text", self.kernel.registry.templates)
        self.assertTrue(widget["properties"]["resized"])

    def test_scale_hook_identity_changes_reject_entire_update(self):
        self.kernel.create_widget("text", overrides={"program":
            "def on_resize(api, widget, page, session):\n    widget['widget_id'] = 'wrong'\n"})
        before = copy.deepcopy(self.kernel.session)
        with self.assertRaisesRegex(ValueError, "cannot change widget_id"):
            self.kernel.configure_pages(None, {"dpi": 192}, scale_widgets=True)
        self.assertEqual(self.kernel.session, before)


class PageConfigurationDialogTests(unittest.TestCase):
    def setUp(self):
        self.root = app.tk.Tk()
        self.root.withdraw()
        self.addCleanup(self.root.destroy)
        self.root.kernel = app.WhiteboardKernel()
        self.root.refresh_all = mock.Mock()
        self.root.log = mock.Mock()
        self.dialog = app.PageConfigDialog(self.root)
        self.dialog.withdraw()
        self.errors = []
        patcher = mock.patch.object(app.messagebox, "showerror", side_effect=lambda *args, **kw: self.errors.append(args))
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_form_batch_preserves_titles_and_saves_reusable_configuration(self):
        second = self.root.kernel.add_page("Second title")
        self.dialog.scope_var.set("session")
        self.dialog.paper_var.set("A5")
        self.dialog.orientation_var.set("landscape")
        self.dialog.on_paper_change()
        self.dialog.defaults_var.set(True)
        self.dialog.apply()
        self.assertFalse(self.errors, self.errors)
        self.assertEqual(second["title"], "Second title")
        self.assertEqual(second["orientation"], "landscape")
        self.dialog.save_configuration_widget()
        self.assertFalse(self.errors, self.errors)
        widget = self.root.kernel.get_page(self.dialog.page_id)["widgets"][-1]
        self.assertEqual(widget["kind"], "page_configuration")
        self.assertNotIn("title", widget["properties"]["page_updates"])
        self.assertTrue(widget["properties"]["set_defaults"])

    def test_advanced_json_custom_dimensions_and_bad_color(self):
        self.dialog.notebook.select(1)
        self.dialog.text.delete("1.0", "end")
        self.dialog.text.insert("1.0", json.dumps({"paper": "Custom", "width_mm": 100, "height_mm": 150}))
        self.dialog.apply()
        self.assertFalse(self.errors, self.errors)
        self.assertEqual(self.root.kernel.current_page()["width_mm"], 100)
        before = copy.deepcopy(self.root.kernel.session)
        self.dialog.notebook.select(0)
        self.dialog.background_var.set("no-such-color")
        self.dialog.apply()
        self.assertTrue(self.errors)
        self.assertEqual(self.root.kernel.session, before)


if __name__ == "__main__":
    unittest.main()
