import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("import_epub.py")
SPEC = importlib.util.spec_from_file_location("import_epub", MODULE_PATH)
IMPORTER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(IMPORTER)


def write_fixture(path: Path) -> None:
    with zipfile.ZipFile(path, "w") as epub:
        epub.writestr("META-INF/container.xml", '''<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf"/></rootfiles></container>''')
        epub.writestr("OEBPS/book.opf", '''<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Fixture Chemistry</dc:title><dc:creator>Test Author</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ch1" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/></spine></package>''')
        epub.writestr("OEBPS/nav.xhtml", '''<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="chapter.xhtml#atoms">Atomic Structure</a></li></ol></nav></body></html>''')
        epub.writestr("OEBPS/chapter.xhtml", '''<html xmlns="http://www.w3.org/1999/xhtml"><body><h1 id="atoms">Atomic Structure</h1><p>Atoms contain <strong>protons</strong> and electrons. The equation <math><msup><mi>e</mi><mn>2</mn></msup></math> is retained.</p><ol><li>First orbital</li><li>Second orbital</li></ol><table><tr><th>Particle</th><th>Charge</th></tr><tr><td>Proton</td><td>+1</td></tr></table><figure><figcaption>Figure 1. Atomic structure.</figcaption><img src="assets/unverified.png" alt="Atom"/></figure><script>alert("unsafe")</script></body></html>''')


class EpubImportTests(unittest.TestCase):
    def test_import_is_stable_sanitizes_content_and_deduplicates_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            epub_path = root / "fixture.epub"
            output = root / "out"
            write_fixture(epub_path)
            config_path = root / "source.json"
            config = {"sourceUrl": "https://example.org/book/", "attribution": "Fixture Chemistry by Test Author; imported and normalized.", "license": {"identifier": "CC-BY-4.0", "name": "CC BY 4.0", "url": "https://creativecommons.org/licenses/by/4.0/"}, "publication": {"title": "Fixture Chemistry", "authors": ["Test Author"], "publisher": "Test Press", "subjects": ["Chemistry"], "publishedAt": "2026"}}
            config_path.write_text(json.dumps(config), "utf-8")
            first = IMPORTER.import_epub(epub_path, output, config_path, None)
            second = IMPORTER.import_epub(epub_path, output, config_path, None)
            self.assertEqual(first["edition"]["id"], second["edition"]["id"])
            self.assertEqual(len(json.loads((output / "manifest.json").read_text())["editions"]), 1)
            edition = json.loads(Path(first["editionPath"]).read_text())
            self.assertGreaterEqual(edition["importReport"]["passageCount"], 5)
            self.assertTrue(edition["content"][0]["contentPath"].startswith("editions/"))
            section_path = output / edition["content"][0]["contentPath"]
            section = json.loads(section_path.read_text())
            serialized = json.dumps(section["blocks"])
            self.assertIn("<strong>protons</strong>", serialized)
            self.assertIn("<msup>", serialized)
            self.assertIn('"ordered": true', serialized)
            self.assertIn("Figure 1. Atomic structure.", serialized)
            self.assertEqual(next(block for block in section["blocks"] if block["type"] == "table")["headers"], ["Particle", "Charge"])
            self.assertNotIn("<script", serialized)
            self.assertIn("Removed unsupported or executable <script>", " ".join(edition["importReport"]["warnings"]))
            manifest = json.loads((output / "manifest.json").read_text())
            self.assertEqual(manifest["publications"][0]["subjects"], ["Chemistry"])
            self.assertTrue((output / edition["searchIndexPath"]).is_file())

    def test_rejects_unsafe_archive_paths(self):
        with self.assertRaises(ValueError):
            IMPORTER.safe_member("../escape.xhtml")


if __name__ == "__main__":
    unittest.main()
