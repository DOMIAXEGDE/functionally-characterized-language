import importlib.util
import tempfile
import unittest
from pathlib import Path

from pypdf import PdfReader


path = Path(__file__).resolve().parents[1] / "apps" / "book-compiler.py"
spec = importlib.util.spec_from_file_location("book_compiler", path)
compiler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compiler)


class BookCompilationTests(unittest.TestCase):
    def setUp(self):
        self.kernel = compiler.matrix.WhiteboardKernel()
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.pdf = Path(self.directory.name) / "exported.pdf"

    def render(self, **options):
        compiler.compile_book({"book": self.kernel.session, "options": options}, self.pdf)
        return PdfReader(self.pdf)

    def test_book_order_page_sizes_and_restricted_range(self):
        self.kernel.session["title"] = "Compiled book"
        self.kernel.create_widget("text", overrides={"properties": {"text": "First page"}})
        second = self.kernel.add_page("Landscape")
        self.kernel.configure_pages([second["page_id"]], {"paper": "Letter", "orientation": "landscape"})
        self.kernel.create_widget("code-block", page_id=second["page_id"], overrides={"properties": {"code": "print(42)"}})
        result = self.render(page_range="2")
        self.assertEqual(len(result.pages), 1)
        self.assertEqual(tuple(result.pages[0].mediabox[2:]), (792, 612))
        self.assertEqual(result.metadata.title, "Compiled book")
        self.assertIn("print(42)", result.pages[0].extract_text())
        self.assertNotIn("First page", result.pages[0].extract_text())

    def test_custom_monospace_drawing_compiles_as_data(self):
        program = '''def draw(api, widget, page, session):
    api.draw_text(14, 24, widget["properties"]["code"], font_size=14,
                  font_family="Consolas", width=560, bold=True, italic=True,
                  fill="#13579b", tags="custom_source")
'''
        code = '  path = "C:\\src"    # ([])  '
        widget = self.kernel.create_widget("code-block")
        widget.update(program=program)
        widget["properties"]["code"] = code
        result = self.render(include_metadata=False)
        self.assertIn(code, result.pages[0].extract_text())
        fonts = result.pages[0]["/Resources"]["/Font"].get_object()
        self.assertTrue(any("bold" in str(font.get_object()["/BaseFont"]).lower() for font in fonts.values()))

    def test_unavailable_drawing_operations_and_linked_images_report_errors(self):
        widget = self.kernel.create_widget("free_program")
        widget["program"] = "def draw(api, widget, page, session):\n    api.create_page('Page 2')"
        with self.assertRaisesRegex(ValueError, "local Matrix application"):
            self.render()
        self.kernel.delete_widget(widget["widget_id"])
        image = self.kernel.create_widget("png_image")
        image["properties"]["path"] = "linked.png"
        with self.assertRaisesRegex(ValueError, "Embed the PNG"):
            self.render()

    def test_all_stock_kinds_render(self):
        for kind in self.kernel.registry.templates:
            page = self.kernel.add_page(kind)
            self.kernel.create_widget(kind, page_id=page["page_id"])
        result = self.render()
        self.assertEqual(len(result.pages), 1 + len(self.kernel.registry.templates))


if __name__ == "__main__":
    unittest.main()
