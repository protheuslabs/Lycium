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
            {"id": "ii", "type": "exercise-part", "label": "ii", "text": "At 25 °C."},
            {"id": "q2", "type": "exercise", "label": "13", "text": "Balance the equation.", "questions": []},
        ]
        grouped, count = INGEST.group_exercise_parts(blocks)
        self.assertEqual(count, 2)
        self.assertEqual(len(grouped), 2)
        self.assertEqual(grouped[0]["questions"][0]["children"][0]["text"], "At 25 °C.")
        passage = INGEST.passage_from_block(edition_id="e", node_id="n", block=grouped[0], source_url="https://example.org", attribution="Attribution", license_data={"identifier": "CC-BY-4.0"})
        self.assertIn("For H2O. At 25 °C.", passage["text"])

    def test_alphabetic_c_is_not_treated_as_a_roman_numeral(self):
        blocks = [
            {"id": "parent", "type": "exercise", "label": "1", "text": "Explain.", "questions": []},
            {"id": "a", "type": "exercise-part", "label": "a", "text": "First."},
            {"id": "b", "type": "exercise-part", "label": "b", "text": "Second."},
            {"id": "c", "type": "exercise-part", "label": "c", "text": "Third."},
        ]
        grouped, _ = INGEST.group_exercise_parts(blocks)
        self.assertEqual([item["label"] for item in grouped[0]["questions"]], ["a", "b", "c"])
        self.assertNotIn("children", grouped[0]["questions"][1])

    def test_check_your_learning_heading_anchors_labeled_parts_but_answer_choices_are_solutions(self):
        grouped, _ = INGEST.group_exercise_parts([
            {"id": "check", "type": "exercise", "text": "Check Your Learning"},
            {"id": "a", "type": "exercise-part", "label": "a", "text": "Calculate the density."},
            {"id": "b", "type": "exercise-part", "label": "b", "text": "Explain the result."},
            {"id": "answer", "type": "solution", "text": "Answer:"},
        ])
        self.assertEqual([item["label"] for item in grouped[0]["questions"]], ["a", "b"])
        numeric_answer = PDF.classify_block("(a) 0.599 cm3; (b) 8.91 g/cm3", 79, "node", 0)
        self.assertEqual(numeric_answer["type"], "solution")

    def test_numbered_parent_missed_by_prompt_classifier_is_recovered_from_adjacent_parts(self):
        grouped, count = INGEST.group_exercise_parts([
            {"id": "parent", "type": "paragraph", "text": "46. Indicate whether the following quantities are exact or measured:"},
            {"id": "a", "type": "exercise-part", "label": "a", "text": "the number of eggs in a basket"},
            {"id": "b", "type": "exercise-part", "label": "b", "text": "the mass of a dozen eggs"},
        ])
        self.assertEqual(count, 2)
        self.assertEqual(grouped[0]["type"], "exercise")
        self.assertEqual(grouped[0]["label"], "46")
        self.assertEqual([item["label"] for item in grouped[0]["questions"]], ["a", "b"])

    def test_restricted_license_markers_withhold_blocks_without_leaking_text(self):
        for marker in ("CC BY-NC-SA 4.0", "CC BY NC SA", "CC BY-NC-SA"):
            self.assertTrue(INGEST.has_restricted_license_marker(marker))
        source = {"id": "caption-1", "type": "figure", "caption": "Figure 2.1 Sensitive caption CC BY-NC-SA 4.0", "sourcePage": 9}
        redacted = INGEST.withheld_block(source)
        self.assertEqual(redacted["id"], source["id"])
        self.assertEqual(redacted["sourcePage"], 9)
        self.assertTrue(redacted["withheld"])
        self.assertNotIn("Sensitive", str(redacted))
        self.assertNotIn("NC-SA", str(redacted))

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

    def test_exercise_heading_embedded_parent_is_split_and_page_header_removed(self):
        paragraphs = PDF.page_paragraphs(["Exercises", "1. Explain the relationship. 2. Identify the result.", "(a) First part.", "(b) Second part.", "(c) Third part."])
        self.assertEqual(paragraphs[:3], ["Exercises", "1. Explain the relationship.", "2. Identify the result."])
        parent = PDF.classify_block(paragraphs[2], 23, "section", 1)
        parts = [PDF.classify_block(item, 23, "section", index + 2) for index, item in enumerate(paragraphs[3:])]
        grouped, _ = INGEST.group_exercise_parts([parent, *parts])
        self.assertEqual([item["label"] for item in grouped[0]["questions"]], ["a", "b", "c"])
        self.assertNotIn("children", grouped[0]["questions"][1])
        self.assertNotIn("KEY TERMS", PDF.normalized_lines("KEY TERMS, KEY EQUATIONS, SUMMARIES, AND EXERCISES (CHAPTER 1) | 9"))

    def test_marked_blocks_are_withheld_from_new_edition_output(self):
        block = PDF.classify_block("Figure 1.2 Diagram caption. By: OpenStax CC BY-NC-SA 4.0", 4, "node", 0)
        self.assertTrue(INGEST.has_restricted_license_marker(INGEST.searchable_block_text(block)))
        split_marker = {"id": "table", "type": "table", "caption": "Table 1.2 By: OpenStax CC", "sourceText": "BY-NC-SA 4.0 source material"}
        self.assertTrue(INGEST.has_restricted_license_marker(INGEST.searchable_block_text(split_marker)))
        withheld = INGEST.withheld_block(block)
        self.assertTrue(withheld["withheld"])
        self.assertIsNone(INGEST.passage_from_block(edition_id="edition", node_id="node", block=withheld, source_url="https://example.org", attribution="Attribution", license_data={"identifier": "CC-BY-4.0"}))

    def test_existing_restricted_citations_are_tombstoned_without_changing_ids(self):
        import json
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            edition_id = "louis-old"
            node_id = "louis-old-section"
            section_path = f"editions/{edition_id}/sections/{node_id}.json"
            index_path = f"editions/{edition_id}/search-index.json"
            edition = {"id": edition_id, "publicationId": "louis", "content": [{"id": node_id, "title": "Section", "kind": "section", "contentPath": section_path}], "searchIndexPath": index_path, "importReport": {"warnings": []}}
            (root / "editions" / edition_id).mkdir(parents=True)
            INGEST.write_json(root / "editions" / edition_id / "edition.json", edition)
            INGEST.write_json(root / section_path, {"contentNodeId": node_id, "editionId": edition_id, "blocks": [{"id": "stable-block", "type": "figure", "caption": "Figure 1.2 marked caption CC BY-NC-SA 4.0", "sourcePage": 3}]}, indent=None)
            passage = {"id": "stable-passage", "contentNodeId": node_id, "stableAnchor": "stable-block", "text": "marked caption CC BY-NC-SA 4.0", "sourcePage": 3, "sourceUrl": "https://example.org", "attribution": "Attribution", "license": {"identifier": "CC-BY-4.0"}}
            INGEST.write_json(root / index_path, {"editionId": edition_id, "passages": [passage]}, indent=None)
            INGEST.write_json(root / "manifest.json", {"contractVersion": "library-v1", "publications": [{"id": "louis"}], "editions": [{"id": edition_id, "publicationId": "louis", "importReport": {"warnings": []}}]})
            self.assertEqual(PDF.redact_existing_restricted_passages(root, "louis"), 2)
            redacted_passage = json.loads((root / index_path).read_text())["passages"][0]
            self.assertEqual(redacted_passage["id"], "stable-passage")
            self.assertEqual(redacted_passage["status"], "withheld")
            self.assertNotIn("NC-SA", redacted_passage["text"])
            redacted_block = json.loads((root / section_path).read_text())["blocks"][0]
            self.assertEqual(redacted_block["id"], "stable-block")
            self.assertTrue(redacted_block["withheld"])

    def test_pdf_numbering_classifier_does_not_mistake_decimal_measurements_for_exercises(self):
        decimal = PDF.classify_block("2.5 g of sodium chloride", 4, "section", 0)
        question = PDF.classify_block("12. Calculate the mass of the sample.", 4, "section", 1)
        multi_part_parent = PDF.classify_block("40. A large piece of jewelry has a mass of 132.6 g. What substance is it?", 4, "section", 2)
        subquestion = PDF.classify_block("a) Determine the number of moles.", 4, "section", 2)
        self.assertEqual(decimal["type"], "paragraph")
        self.assertEqual(question["type"], "exercise")
        self.assertEqual(multi_part_parent["type"], "exercise")
        self.assertEqual(subquestion["type"], "exercise-part")


if __name__ == "__main__":
    unittest.main()
