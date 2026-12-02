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

    def test_generic_repairs_are_conservative_around_scientific_notation(self):
        self.assertEqual(INGEST.repair_prose_artifacts("lo wer life spe cific"), "lower life specific")
        self.assertEqual(INGEST.repair_prose_artifacts("theelectron moves between orbitals"), "the electron moves between orbitals")
        self.assertEqual(INGEST.repair_prose_artifacts("H2O = 18 g and SO4^2−"), "H2O = 18 g and SO4^2−")
        self.assertEqual(INGEST.normalize_pdf_lines(["inter-", "national chemistry"]), ["international chemistry"])
        self.assertEqual(INGEST.normalize_pdf_lines(["carbon-", "14 isotope"]), ["carbon-", "14 isotope"])

    def test_repeated_marginalia_and_duplicate_heading_detection(self):
        pages = [["Chapter 1 · Chemistry", "Header", "Body one", "Footer 2022"], ["Chapter 1 · Chemistry", "Header", "Body two", "Footer 2022"], ["Chapter 1 · Chemistry", "Header", "Body three", "Footer 2022"]]
        repeated = INGEST.repeated_page_marginalia(pages)
        self.assertEqual(repeated, {"chapter 1 · chemistry", "header", "footer 2022"})
        self.assertEqual(INGEST.remove_repeated_marginalia(pages[0], repeated), ["Body one"])
        blocks, removed = INGEST.remove_adjacent_duplicate_headings([{"type": "heading", "text": "Atomic Structure"}, {"type": "heading", "text": " Atomic Structure "}, {"type": "paragraph", "text": "Body"}])
        self.assertEqual(removed, 1)
        self.assertEqual(len(blocks), 2)

    def test_exercise_subquestions_are_grouped_and_searchable(self):
        blocks = [
            {"id": "q1", "type": "exercise", "label": "12", "text": "Calculate the mass.", "questions": []},
            {"id": "a", "type": "exercise-part", "label": "a", "text": "For H2O."},
            {"id": "i", "type": "exercise-part", "label": "i", "text": "At 25 °C."},
            {"id": "q2", "type": "exercise", "label": "13", "text": "Balance the equation.", "questions": []},
        ]
        grouped, count = INGEST.group_exercise_parts(blocks)
        self.assertEqual(count, 2)
        self.assertEqual(len(grouped), 2)
        self.assertEqual(grouped[0]["questions"][0]["children"][0]["text"], "At 25 °C.")
        passage = INGEST.passage_from_block(edition_id="e", node_id="n", block=grouped[0], source_url="https://example.org", attribution="Attribution", license_data={"identifier": "CC-BY-4.0"})
        self.assertIn("For H2O. At 25 °C.", passage["text"])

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

    def test_versioned_edition_identity_and_manifest_preserve_prior_editions(self):
        first_hash = "a" * 64
        second_hash = "b" * 64
        first_id = INGEST.versioned_edition_id("chemistry-book", first_hash, 2)
        second_id = INGEST.versioned_edition_id("chemistry-book", second_hash, 2)
        self.assertNotEqual(first_id, second_id)
        self.assertNotEqual(first_id, INGEST.versioned_edition_id("chemistry-book", first_hash, 3))
        with self.assertRaises(ValueError):
            INGEST.versioned_edition_id("chemistry-book", "not-a-hash", 1)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            publication = {"id": "book", "title": "Book", "editionIds": [first_id]}
            INGEST.merge_manifest(root, publication, {"id": first_id, "publicationId": "book"})
            INGEST.merge_manifest(root, publication, {"id": second_id, "publicationId": "book"})
            manifest = __import__("json").loads((root / "manifest.json").read_text("utf-8"))
            self.assertEqual(manifest["publications"][0]["editionIds"], [second_id, first_id])
            self.assertEqual({item["id"] for item in manifest["editions"]}, {first_id, second_id})
            self.assertEqual(manifest["editions"][0]["id"], second_id)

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

    def test_pdf_numbering_classifier_does_not_mistake_decimal_measurements_for_exercises(self):
        decimal = PDF.classify_block("2.5 g of sodium chloride", 4, "section", 0)
        question = PDF.classify_block("12. Calculate the mass of the sample.", 4, "section", 1)
        subquestion = PDF.classify_block("a) Determine the number of moles.", 4, "section", 2)
        self.assertEqual(decimal["type"], "paragraph")
        self.assertEqual(question["type"], "exercise")
        self.assertEqual(subquestion["type"], "exercise-part")


if __name__ == "__main__":
    unittest.main()
