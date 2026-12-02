import importlib.util
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).parent
SPEC = importlib.util.spec_from_file_location("library_ingest", ROOT / "library_ingest.py")
INGEST = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(INGEST)

PDF_SPEC = importlib.util.spec_from_file_location("import_louis_pdf", ROOT / "import_louis_pdf.py")
PDF = importlib.util.module_from_spec(PDF_SPEC)
PDF_SPEC.loader.exec_module(PDF)


class SharedIngestTests(unittest.TestCase):
    def test_repairs_single_character_extraction_splits_and_preserves_articles(self):
        self.assertEqual(INGEST.repair_single_letter_spacing("e lectrons and o xygen"), "electrons and oxygen")
        self.assertEqual(INGEST.repair_single_letter_spacing("a lmost all b ythe next line"), "almost all by the next line")
        self.assertEqual(INGEST.repair_single_letter_spacing("w as t he next l ine"), "was the next line")
        self.assertEqual(INGEST.repair_single_letter_spacing("a few atoms and I am"), "a few atoms and I am")
        self.assertEqual(INGEST.repair_single_letter_spacing("x = e + 2"), "x = e + 2")

    def test_passage_index_includes_structured_lists_and_tables(self):
        passage = INGEST.passage_from_block(
            edition_id="edition",
            node_id="section",
            block={"id": "block", "type": "table", "caption": "Atomic particles", "headers": ["Name"], "rows": [["proton"]]},
            source_url="https://example.org/book",
            attribution="Example attribution",
            license_data={"identifier": "CC-BY-4.0", "name": "CC BY 4.0", "attribution": "Example attribution"},
        )
        self.assertIn("Atomic particles Name proton", passage["text"])

    def test_original_document_copy_is_local_and_rejects_path_traversal(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source.pdf"
            source.write_bytes(b"licensed source")
            relative = INGEST.copy_source_document(source, root / "public", "originals/book.pdf")
            self.assertEqual(relative, "originals/book.pdf")
            self.assertEqual((root / "public" / relative).read_bytes(), source.read_bytes())
            with self.assertRaises(ValueError):
                INGEST.copy_source_document(source, root / "public", "../outside.pdf")

    def test_louis_toc_detector_skips_cover_contents_and_continuations(self):
        self.assertTrue(PDF.is_contents_page("CONTENTS\nChapter 1\nOpenStax\n3\nSection 1.1\nOpenStax\n10"))
        self.assertTrue(PDF.is_contents_page("Section 2.2\nOpenStax\n117\nSection 2.3\nOpenStax\n124"))
        self.assertFalse(PDF.is_contents_page("PREFACE\nWelcome to chemistry\nChapter 1 introduces matter."))

    def test_pdf_caption_lines_are_reassembled_and_attribution_is_separated(self):
        blocks = PDF.page_paragraphs([
            "Figure 2.1 The sample extends to the edge of",
            "the container. By: Example University CC BY 4.0",
            "The next paragraph begins with a capitalized word.",
        ])
        self.assertEqual(len(blocks), 2)
        figure = PDF.classify_block(blocks[0], 12, "section", 0)
        self.assertEqual(figure["caption"], "Figure 2.1 The sample extends to the edge of the container.")
        self.assertEqual(figure["attribution"], "Example University CC BY 4.0")
        self.assertEqual(blocks[1], "The next paragraph begins with a capitalized word.")


if __name__ == "__main__":
    unittest.main()
