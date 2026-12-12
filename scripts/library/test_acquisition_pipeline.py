import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "library"))
sys.path.insert(0, str(ROOT / "scripts" / "library" / "providers"))

from acquisition_queue import initial_status, seed, transition
from provider_common import creative_commons_license
from project_gutenberg import normalize_row


class LicenseNormalizationTests(unittest.TestCase):
    def test_cc_by_and_nc_are_distinguished(self):
        by = creative_commons_license("https://creativecommons.org/licenses/by/4.0/")
        nc = creative_commons_license("https://creativecommons.org/licenses/by-nc-sa/4.0/")
        self.assertEqual(by["identifier"], "CC-BY-4.0")
        self.assertTrue(by["permissions"]["commercial"])
        self.assertEqual(nc["identifier"], "CC-BY-NC-SA-4.0")
        self.assertFalse(nc["permissions"]["commercial"])
        self.assertTrue(nc["permissions"]["adapt"])

    def test_unknown_license_fails_closed(self):
        item = creative_commons_license("https://publisher.example/terms")
        self.assertEqual(item["identifier"], "UNRESOLVED")
        self.assertIsNone(item["permissions"]["redistribute"])


class GutenbergCandidateTests(unittest.TestCase):
    def test_candidate_is_landing_page_only_and_rights_pending(self):
        item = normalize_row({"Text#": "42", "Type": "Text", "Title": "Logic and Philosophy", "Language": "en", "Authors": "A. Author", "Subjects": "Logic", "Bookshelves": "Philosophy"})
        self.assertEqual(item["catalogUrl"], "https://www.gutenberg.org/ebooks/42")
        self.assertEqual(item["formats"], [])
        self.assertEqual(item["rightsReview"], "per_title_and_territory_review")
        self.assertIsNone(normalize_row({"Text#": "1", "Type": "Audio", "Title": "Science"}))


class AcquisitionQueueTests(unittest.TestCase):
    def test_seed_deduplicates_and_transition_is_persisted(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            batch = root / "batch.json"
            queue = root / "queue.json"
            batch.write_text(json.dumps({"provider": "open_textbook_library", "candidates": [
                {"providerId": "17", "title": "Already in Library", "license": {"identifier": "CC-BY-4.0", "name": "Attribution"}},
                {"providerId": "18", "title": "New Book", "license": {"identifier": "UNRESOLVED"}, "licenseReview": "manual", "formats": [{"url": "https://example.test/book.pdf"}]},
            ]}), encoding="utf-8")
            published = [{"id": "otl-17-already-in-library", "title": "Already in Library"}]
            published_path = root / "published.json"
            published_path.write_text(json.dumps(published), encoding="utf-8")
            result = seed(batch, queue, published_path)
            self.assertEqual(result["added"], 2)
            raw = json.loads(queue.read_text(encoding="utf-8"))
            self.assertEqual(raw["candidates"]["open_textbook_library:17"]["status"], "duplicate")
            self.assertEqual(raw["candidates"]["open_textbook_library:17"]["duplicateOf"], published[0]["id"])
            self.assertEqual(raw["candidates"]["open_textbook_library:18"]["status"], "rights_verification_pending")
            result = transition(queue, "open_textbook_library:18", "temporarily_blocked", "provider timed out", None, "timeout")
            self.assertEqual(result["retryCount"], 1)
            saved = json.loads(queue.read_text(encoding="utf-8"))["candidates"]["open_textbook_library:18"]
            self.assertIsNotNone(saved["nextAttemptAt"])
            self.assertEqual(saved["errorCategory"], "timeout")

    def test_noncommercial_books_remain_reviewable_not_discarded(self):
        candidate = {"license": {"identifier": "CC-BY-NC-SA-4.0", "name": "Attribution-NonCommercial-ShareAlike"}}
        self.assertEqual(initial_status(candidate, None)[0], "manual_review_required")


if __name__ == "__main__":
    unittest.main()
