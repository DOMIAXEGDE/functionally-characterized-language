"""Tk integration checks for settings forms and direct code editing."""
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("pdf_matrix_v3_gui", Path(__file__).with_name("pdf-widget-matrix-v3.py"))
app_module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = app_module
spec.loader.exec_module(app_module)


class SettingsGuiTests(unittest.TestCase):
    def setUp(self):
        self.app = app_module.WhiteboardApp()
        self.app.withdraw()
        self.errors = patch.object(app_module.messagebox, "showerror")
        self.showerror = self.errors.start()

    def tearDown(self):
        self.app.destroy()
        self.errors.stop()

    def dialog(self, kind="text"):
        widget = self.app.kernel.create_widget(kind)
        self.app.refresh_all(select_widget_id=widget["widget_id"])
        return widget, app_module.WidgetSettingsDialog(self.app, widget["widget_id"])

    def test_forms_cover_every_builtin_and_saved_extra_property(self):
        for kind in self.app.kernel.registry.names():
            with self.subTest(kind=kind):
                widget, dialog = self.dialog(kind)
                self.app.update()
                self.assertTrue(set(widget["properties"]) <= set(dialog.properties_form.fields))
                self.assertEqual(dialog.properties_form.updates(), {})
                self.assertEqual(dialog.record_form.updates(), {})
                dialog.destroy()
        widget = self.app.kernel.create_widget("text", overrides={"properties": {"custom_parameter": 42}})
        dialog = app_module.WidgetSettingsDialog(self.app, widget["widget_id"])
        self.assertIn("custom_parameter", dialog.properties_form.fields)
        dialog.destroy()

    def test_selective_bulk_apply_and_saved_configuration(self):
        first, dialog = self.dialog()
        second = self.app.kernel.create_widget("text", overrides={"properties": {"text": "Unique content"}})
        dialog.properties_form.fields["font_size"]["variable"].set("32")
        self.assertEqual(dialog.properties_form.updates(), {"font_size": 32})
        dialog.scope_var.set("Same kind on this page")
        dialog.apply()
        self.assertEqual(first["properties"]["font_size"], 32)
        self.assertEqual(second["properties"]["font_size"], 32)
        self.assertEqual(second["properties"]["text"], "Unique content")
        dialog.properties_form.fields["font_size"]["variable"].set("36")
        dialog.save_configuration()
        config = self.app.selected_widget()
        self.assertEqual(config["kind"], "widget_configuration")
        self.assertEqual(first["properties"]["font_size"], 32)
        self.app.run_selected_widget_action()
        self.assertEqual(second["properties"]["font_size"], 36)
        self.showerror.assert_not_called()

    def test_invalid_input_and_unchecked_input_do_not_change_widgets(self):
        widget, dialog = self.dialog()
        before = app_module.deep_copy(widget)
        field = dialog.properties_form.fields["font_size"]
        field["variable"].set("not a number")
        dialog.apply()
        self.showerror.assert_called_once()
        self.assertEqual(widget, before)
        field["enabled"].set(False)
        self.assertEqual(dialog.properties_form.updates(), {})
        dialog.destroy()

    def test_configuration_form_edits_card_without_running_it(self):
        target = self.app.kernel.create_widget("text")
        config, dialog = self.dialog("widget_configuration")
        field = dialog.properties_form.fields["property_updates"]
        field["text"].delete("1.0", "end")
        field["text"].insert("1.0", '{"font_size": 44}')
        self.app.update()
        self.assertTrue(field["enabled"].get())
        dialog.apply()
        self.assertEqual(config["properties"]["property_updates"], {"font_size": 44})
        self.assertNotEqual(target["properties"]["font_size"], 44)
        self.app.kernel.apply_configuration(config["widget_id"])
        self.assertEqual(target["properties"]["font_size"], 44)
        self.showerror.assert_not_called()
        dialog.destroy()

    def test_page_settings_save_apply_and_new_page_defaults(self):
        dialog = app_module.PageConfigDialog(self.app)
        dialog.paper_var.set("Letter")
        dialog.orientation_var.set("landscape")
        dialog.on_paper_change()
        dialog.defaults_var.set(True)
        dialog.save_configuration_widget()
        config = self.app.selected_widget()
        page = self.app.kernel.current_page()
        self.assertEqual(page["width_mm"], 210)
        self.app.kernel.apply_configuration(config["widget_id"])
        self.assertEqual(page["width_mm"], 279.4)
        self.assertEqual(page["height_mm"], 215.9)
        new_page = self.app.kernel.add_page()
        self.assertEqual(new_page["orientation"], "landscape")
        self.assertEqual(new_page["paper"], "Letter")
        self.showerror.assert_not_called()
        dialog.destroy()

    def test_invalid_inspector_blocks_running_saved_configuration(self):
        target = self.app.kernel.create_widget("text")
        config = self.app.kernel.create_widget("widget_configuration", overrides={
            "properties": {"property_updates": {"font_size": 52}},
        })
        self.app.refresh_all(select_widget_id=config["widget_id"])
        self.app.properties_text.delete("1.0", "end")
        self.app.properties_text.insert("1.0", "{invalid json")
        self.app.run_selected_widget_action()
        self.showerror.assert_called_once()
        self.assertNotEqual(target["properties"]["font_size"], 52)

    def test_page_configuration_invalid_color_is_rejected_before_commit(self):
        page = self.app.kernel.current_page()
        config = self.app.kernel.create_widget("page_configuration", overrides={
            "properties": {"page_updates": {"orientation": "landscape", "background": "invalid-color"}},
        })
        before = app_module.deep_copy(page)
        with self.assertRaises(ValueError):
            self.app.kernel.apply_configuration(config["widget_id"])
        self.assertEqual(page, before)


class InlineCodeGuiTests(unittest.TestCase):
    def setUp(self):
        self.app = app_module.WhiteboardApp()
        self.addCleanup(self.app.destroy)
        # Synthetic key events need a mapped, focused widget on Windows.
        self.app.geometry("+32000+32000")
        self.app.update()
        self.showerror = self.enterContext(patch.object(app_module.messagebox, "showerror"))
        self.enterContext(patch.object(app_module.messagebox, "showinfo"))

    def code_block(self, *, code="original", **overrides):
        return self.app.kernel.create_widget("code-block", overrides={
            "properties": {"code": code, "language": "text", "metadata": {"marker": "untouched"}},
            **overrides,
        })

    def edit(self, widget):
        editor = self.app.begin_code_edit(widget["widget_id"])
        self.assertIsInstance(editor, app_module.tk.Text)
        self.app.update()
        editor.focus_force()
        self.app.update()
        return editor

    def key(self, editor, event):
        editor.event_generate(event)
        self.app.update()

    def test_ctrl_enter_submits_exact_ascii_to_json_without_an_extra_newline(self):
        widget = self.code_block()
        before = app_module.deep_copy(widget)
        editor = self.edit(widget)
        self.assertEqual(editor.get("1.0", "end-1c"), "original")
        self.app.kernel.dirty = False
        editor.delete("1.0", "end")
        printable = "".join(chr(codepoint) for codepoint in range(32, 127))
        editor.insert("1.0", printable)
        self.key(editor, "<Return>")
        editor.insert("insert", '\t{"quote": "\\\"", "path": "a\\\\b"}  \n')
        expected = printable + '\n\t{"quote": "\\\"", "path": "a\\\\b"}  \n'
        self.assertEqual(editor.get("1.0", "end-1c"), expected)
        self.assertEqual(widget, before, "typing and plain Return should edit only the draft")
        self.assertFalse(self.app.kernel.dirty)
        self.key(editor, "<Control-Return>")
        self.assertIsNone(self.app.code_editor)
        self.assertEqual(widget["properties"], {**before["properties"], "code": expected})
        self.assertEqual(widget["program"], before["program"])
        self.assertTrue(self.app.kernel.dirty)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "ascii.json"
            self.app.kernel.save(str(path))
            saved = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(saved["pages"][0]["widgets"][0]["properties"]["code"], expected)
            reloaded = app_module.WhiteboardKernel()
            reloaded.load(str(path))
            self.assertEqual(reloaded.get_widget(widget["widget_id"])["properties"]["code"], expected)
        self.showerror.assert_not_called()

    def test_escape_discards_changes_and_does_not_dirty_session(self):
        widget = self.code_block()
        editor = self.edit(widget)
        self.app.kernel.dirty = False
        editor.insert("end-1c", " unsubmitted")
        self.key(editor, "<Escape>")
        self.assertIsNone(self.app.code_editor)
        self.assertEqual(widget["properties"]["code"], "original")
        self.assertFalse(self.app.kernel.dirty)

    def test_delete_key_edits_character_instead_of_deleting_widget(self):
        widget = self.code_block(code="A*B")
        editor = self.edit(widget)
        editor.mark_set("insert", "1.1")
        with patch.object(self.app, "delete_widget") as delete_widget:
            self.key(editor, "<Delete>")
        delete_widget.assert_not_called()
        self.assertEqual(editor.get("1.0", "end-1c"), "AB")
        self.key(editor, "<Control-Return>")
        self.assertEqual(widget["properties"]["code"], "AB")

    def test_validation_failure_retains_draft_for_correction(self):
        program = (
            "def draw(api, widget, page, session):\n    api.draw_code_block()\n"
            "def validate(api, widget, page, session):\n"
            "    if widget['properties']['code'] == 'rejected': return 'Invalid code entry'\n"
        )
        widget = self.code_block(program=program)
        editor = self.edit(widget)
        self.app.kernel.dirty = False
        editor.delete("1.0", "end")
        editor.insert("1.0", "rejected")
        self.key(editor, "<Control-Return>")
        self.assertIs(self.app.code_editor, editor)
        self.assertEqual(editor.get("1.0", "end-1c"), "rejected")
        self.assertEqual(widget["properties"]["code"], "original")
        self.assertFalse(self.app.kernel.dirty)
        editor.delete("1.0", "end")
        self.key(editor, "<Control-Return>")
        self.assertIsNone(self.app.code_editor)
        self.assertEqual(widget["properties"]["code"], "", "An intentionally empty entry must submit")

    def test_locked_code_and_ordinary_widgets_do_not_open_a_code_editor(self):
        for widget in (self.code_block(locked=True), self.app.kernel.create_widget("text")):
            with self.subTest(kind=widget["kind"]):
                self.assertIsNone(self.app.begin_code_edit(widget["widget_id"]))
                self.assertIsNone(self.app.code_editor)

    def test_switching_pages_keeps_an_unsubmitted_draft_out_of_saved_json(self):
        first_page = self.app.kernel.current_page_id
        widget = self.code_block(code="initial source")
        second_page = self.app.kernel.add_page("Second")
        self.app.kernel.current_page_id = first_page
        editor = self.edit(widget)
        draft = 'draft only: <>& "\\\\"  \n'
        editor.delete("1.0", "end")
        editor.insert("1.0", draft)

        def select_page(index):
            self.app.pages_list.selection_clear(0, "end")
            self.app.pages_list.selection_set(index)
            self.app.pages_list.event_generate("<<ListboxSelect>>")
            self.app.update()

        select_page(1)
        self.assertEqual(self.app.kernel.current_page_id, second_page["page_id"])
        self.assertIsNone(self.app.code_editor)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "before_submission.json"
            self.app.kernel.save(str(path))
            raw = path.read_text(encoding="utf-8")
            self.assertNotIn("draft only:", raw)
            self.assertEqual(json.loads(raw)["pages"][0]["widgets"][0]["properties"]["code"], "initial source")

        select_page(0)
        # A single click in the source body reopens this widget's own draft.
        x = round(app_module.PAGE_PAD + widget["x"] + 80 - self.app.canvas.canvasx(0))
        y = round(app_module.PAGE_PAD + widget["y"] + 52 - self.app.canvas.canvasy(0))
        self.app.canvas.event_generate("<ButtonPress-1>", x=x, y=y)
        self.app.canvas.event_generate("<ButtonRelease-1>", x=x, y=y)
        self.app.update()
        restored = self.app.code_editor
        self.assertIsInstance(restored, app_module.tk.Text)
        self.assertEqual(restored.get("1.0", "end-1c"), draft)
        restored.focus_force()
        self.app.update()
        self.key(restored, "<Control-Return>")
        self.assertEqual(widget["properties"]["code"], draft)

    def test_changed_saved_source_is_not_overwritten_by_an_older_draft(self):
        widget = self.code_block()
        editor = self.edit(widget)
        editor.delete("1.0", "end")
        editor.insert("1.0", "my draft")
        self.app.kernel.configure_widgets([widget["widget_id"]], {"code": "newer source"})
        self.key(editor, "<Control-Return>")
        self.assertEqual(widget["properties"]["code"], "newer source")
        self.assertIs(self.app.code_editor, editor)
        self.assertEqual(editor.get("1.0", "end-1c"), "my draft")

    def test_double_click_inside_code_body_edits_while_empty_page_still_adds_widgets(self):
        widget = self.code_block()
        self.app.refresh_all()
        self.app.update()
        def click(page_x, page_y):
            x = app_module.PAGE_PAD + page_x - self.app.canvas.canvasx(0)
            y = app_module.PAGE_PAD + page_y - self.app.canvas.canvasy(0)
            self.app.on_canvas_double_click(SimpleNamespace(x=x, y=y))

        with patch.object(self.app, "add_widget_dialog") as add:
            click(widget["x"] + 75, widget["y"] + 50)
            self.assertIsInstance(self.app.code_editor, app_module.tk.Text)
            add.assert_not_called()
            self.app.cancel_code_edit()
            click(10, 10)
            add.assert_called_once()


if __name__ == "__main__":
    unittest.main()
