import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("import_pressbooks_epub.py")
SPEC = importlib.util.spec_from_file_location("import_pressbooks_epub", MODULE_PATH)
IMPORTER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(IMPORTER)


def write_fixture(path: Path) -> None:
    with zipfile.ZipFile(path, "w") as epub:
        epub.writestr("META-INF/container.xml", '''<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf"/></rootfiles></container>''')
        epub.writestr("OEBPS/book.opf", '''<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Fixture Chemistry</dc:title><dc:creator>Test Author</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ch1" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/></spine></package>''')
        epub.writestr("OEBPS/nav.xhtml", '''<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="chapter.xhtml#atoms">Atomic Structure</a></li></ol></nav></body></html>''')
        epub.writestr("OEBPS/chapter.xhtml", '''<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Atomic Structure</h1><p>Atoms contain <strong>protons</strong> and electrons.</p><script>alert("unsafe")</script></body></html>''')


class PressbooksEpubImportTests(unittest.TestCase):
    def test_import_is_stable_sanitizes_content_and_deduplicates_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            epub_path = root / "fixture.epub"
            output = root / "out"
            write_fixture(epub_path)
            first = IMPORTER.import_epub(epub_path, output, "https://example.org/book/", "Fixture Chemistry by Test Author", "CC-BY-4.0", None)
            second = IMPORTER.import_epub(epub_path, output, "https://example.org/book/", "Fixture Chemistry by Test Author", "CC-BY-4.0", None)
            self.assertEqual(first["edition"]["id"], second["edition"]["id"])
            self.assertEqual(len(json.loads((output / "manifest.json").read_text())["editions"]), 1)
            edition = json.loads(Path(first["editionPath"]).read_text())
            self.assertEqual(edition["importReport"]["passageCount"], 2)
            serialized = json.dumps(edition["content"])
            self.assertIn("<strong>protons</strong>", serialized)
            self.assertNotIn("<script", serialized)
            self.assertIn("Removed unsupported or executable <script>", " ".join(edition["importReport"]["warnings"]))

    def test_rejects_unsafe_archive_paths(self):
        with self.assertRaises(ValueError):
            IMPORTER.safe_member("../escape.xhtml")


if __name__ == "__main__":
    unittest.main()
