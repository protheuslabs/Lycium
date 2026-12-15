import json
import io
import tempfile
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace
from contextlib import redirect_stdout
from unittest import TestCase, main
from unittest.mock import patch

from scripts.library import acquisition_processor as processor
from scripts.library import harvest_oapen_safe
from scripts.library import acquisition_resolvers


class AcquisitionProcessorTests(TestCase):
    def setUp(self):
        processor.LAST_PROVIDER_REQUEST.clear()
        processor.PROVIDER_BACKOFF_UNTIL.clear()

    def test_exact_document_license_required(self):
        source = {"license": {"url": "https://creativecommons.org/licenses/by/4.0/"}, "formats": [{"licenseUri": "https://creativecommons.org/licenses/by-sa/4.0/", "url": "https://public.example/book.pdf"}]}
        allowed, _ = processor.exact_license(source)
        self.assertFalse(allowed)

    def test_license_on_another_format_does_not_clear_selected_pdf(self):
        source = {"license": {"url": "https://creativecommons.org/licenses/by/4.0/"}, "formats": [
            {"type": "text/html", "licenseUri": "https://creativecommons.org/licenses/by/4.0/", "url": "https://public.example/book.html"},
            {"type": "application/pdf", "licenseUri": "https://creativecommons.org/licenses/by-nc/4.0/", "url": "https://public.example/book.pdf"},
        ]}
        allowed, _ = processor.exact_license(source, source["formats"][1])
        self.assertFalse(allowed)

    def test_cc0_and_older_share_alike_versions_are_recognized(self):
        from scripts.library.acquisition_rights import recognized_license

        self.assertEqual(recognized_license("https://creativecommons.org/licenses/by-sa/3.0/"), "CC-BY-SA-3.0")
        self.assertEqual(recognized_license("https://creativecommons.org/publicdomain/zero/1.0/"), "CC0-1.0")

    def test_zenodo_resolver_binds_exact_license_to_original_pdf(self):
        payload = json.dumps({
            "metadata": {"license": {"id": "cc-by-4.0"}},
            "files": [{"key": "textbook.pdf", "size": 1234, "checksum": "md5:" + "a" * 32, "links": {"self": "https://zenodo.org/api/records/123/files/textbook.pdf/content"}}],
        }).encode()

        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://zenodo.org/api/records/123"
            def read(self, _): return payload

        candidate = {"provider": "open_textbook_library", "formats": [{"type": "PDF", "url": "https://zenodo.org/records/123"}]}
        result = acquisition_resolvers.resolve_provider_document(
            candidate, opener=lambda: SimpleNamespace(open=lambda *args, **kwargs: Response()),
            is_public_https=lambda _: True, rate_limit=lambda _: None, timeout=2,
        )
        self.assertTrue(result["evidence"]["verified"])
        resolved = result["candidate"]["formats"][-1]
        self.assertEqual(resolved["licenseUri"], "https://creativecommons.org/licenses/by/4.0/")
        self.assertEqual(processor.pdf_format(result["candidate"]), resolved)
        self.assertTrue(processor.exact_license(result["candidate"], resolved)[0])
        self.assertEqual(resolved["checksum"], "a" * 32)
        self.assertEqual(resolved["checksumAlgorithm"], "MD5")
        self.assertEqual(resolved["sizeBytes"], 1234)
        self.assertEqual(resolved["url"], "https://zenodo.org/records/123/files/textbook.pdf?download=1")

    def test_zenodo_resolver_keeps_ambiguous_pdf_records_in_review(self):
        payload = json.dumps({"metadata": {"license": {"id": "cc-by-4.0"}}, "files": [
            {"key": "one.pdf", "links": {"self": "https://zenodo.org/one.pdf"}},
            {"key": "two.pdf", "links": {"self": "https://zenodo.org/two.pdf"}},
        ]}).encode()

        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://zenodo.org/api/records/123"
            def read(self, _): return payload

        result = acquisition_resolvers.resolve_provider_document(
            {"provider": "open_textbook_library", "formats": [{"type": "PDF", "url": "https://zenodo.org/records/123"}]},
            opener=lambda: SimpleNamespace(open=lambda *args, **kwargs: Response()),
            is_public_https=lambda _: True, rate_limit=lambda _: None, timeout=2,
        )
        self.assertFalse(result["evidence"].get("verified", False))
        self.assertEqual(result["evidence"]["pdfFileCount"], 2)

    def test_zenodo_unsupported_license_still_resolves_document_separately(self):
        payload = json.dumps({"metadata": {"license": {"id": "gpl-3.0-or-later"}}, "files": [
            {"key": "fluid.pdf", "size": 700, "checksum": "md5:" + "c" * 32, "links": {"self": "https://zenodo.org/content/fluid.pdf"}},
        ]}).encode()

        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://zenodo.org/api/records/321"
            def read(self, _): return payload

        result = acquisition_resolvers.resolve_provider_document(
            {"provider": "open_textbook_library", "formats": [{"type": "PDF", "url": "https://zenodo.org/records/321"}]},
            opener=lambda: SimpleNamespace(open=lambda *args, **kwargs: Response()),
            is_public_https=lambda _: True, rate_limit=lambda _: None, timeout=2,
        )
        self.assertTrue(result["evidence"]["documentVerified"])
        self.assertFalse(result["evidence"]["rightsVerified"])
        self.assertNotIn("resolvedDocumentLicenseUri", result["candidate"])
        self.assertEqual(result["candidate"]["formats"][-1]["checksum"], "c" * 32)

    def test_otl_catalog_versioned_license_is_bound_to_its_direct_pdf(self):
        from email.message import Message
        body = b'<html><a href="http://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 License</a></html>'

        class Response:
            status = 200
            headers = Message()
            headers["Content-Type"] = "text/html; charset=utf-8"
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://open.umn.edu/opentextbooks/textbooks/54"
            def read(self, _): return body

        candidate = {"provider": "open_textbook_library", "providerId": "54", "catalogUrl": "https://open.umn.edu/opentextbooks/textbooks/54", "license": {"name": "Attribution"}, "formats": [{"type": "PDF", "url": "https://publisher.example/book.pdf"}]}
        result = acquisition_resolvers.resolve_provider_document(
            candidate, opener=lambda: SimpleNamespace(open=lambda *args, **kwargs: Response()),
            is_public_https=lambda _: True, rate_limit=lambda _: None, timeout=2,
        )
        selected = processor.pdf_format(result["candidate"])
        self.assertEqual(selected["licenseUri"], "https://creativecommons.org/licenses/by/4.0/")
        self.assertTrue(processor.exact_license(result["candidate"], selected)[0])

    def test_otl_catalog_license_conflicts_stay_in_review(self):
        from email.message import Message
        body = b'<html><a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a></html>'

        class Response:
            status = 200
            headers = Message()
            headers["Content-Type"] = "text/html"
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://open.umn.edu/opentextbooks/textbooks/54"
            def read(self, _): return body

        candidate = {"provider": "open_textbook_library", "providerId": "54", "catalogUrl": "https://open.umn.edu/opentextbooks/textbooks/54", "license": {"name": "Attribution-NonCommercial"}, "formats": [{"type": "PDF", "url": "https://publisher.example/book.pdf"}]}
        result = acquisition_resolvers.resolve_provider_document(
            candidate, opener=lambda: SimpleNamespace(open=lambda *args, **kwargs: Response()),
            is_public_https=lambda _: True, rate_limit=lambda _: None, timeout=2,
        )
        self.assertEqual(result["evidence"]["kind"], "provider_resolution_review")
        self.assertIn("conflicts", result["evidence"]["reason"])

    def test_title_only_duplicate_is_review_not_duplicate(self):
        record = {"provider": "oapen", "providerId": "1"}
        source = {"title": "Book A", "formats": []}
        matched, basis = processor.duplicate_match(record, source, [{"title": "Book A", "provider": "other", "providerId": "2"}])
        self.assertEqual(matched, "title_match")
        self.assertEqual(basis, "title_only_review")

    def test_probe_checks_content_range_and_pdf_bytes(self):
        class Response:
            status = 206
            headers = {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Range", "Content-Range": "bytes 0-4/100", "Content-Length": "5"}
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return b"%PDF-"

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.return_value = Response()
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 5, 1)
        self.assertTrue(result["ok"])
        self.assertEqual(result["delivery"], "external_range")

    def test_bad_content_range_rejected(self):
        class Response:
            status = 206
            headers = {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Content-Range": "bytes 1-5/100", "Content-Length": "5"}
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return b"%PDF-"

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.return_value = Response()
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 5, 1)
        self.assertFalse(result["ok"])
        self.assertEqual(result["category"], "invalid_content_range")

    def test_invalid_pdf_response_rejected(self):
        class Response:
            status = 200
            headers = {"Content-Type": "text/html", "Access-Control-Allow-Origin": "*"}
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return b"<html>not pdf</html>"

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.return_value = Response()
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 10, 1)
        self.assertEqual(result["category"], "invalid_document")

    def test_timeout_is_retryable(self):
        from urllib.error import URLError

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "provider_rate_limit"), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.side_effect = URLError(TimeoutError("bounded timeout"))
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 10, 1)
        self.assertEqual(result["category"], "timeout")

    def test_range_ignored_can_be_full_file_delivery_when_cors_is_available(self):
        class Response:
            status = 200
            headers = {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Content-Length": "100"}
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return b"%PDF-1.7"

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.return_value = Response()
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 65536, 1)
        self.assertTrue(result["ok"])
        self.assertEqual(result["delivery"], "external_full_file")

    def test_unexposed_content_range_does_not_claim_range_delivery(self):
        class Response:
            status = 206
            headers = {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Content-Range": "bytes 0-4/100", "Content-Length": "5"}
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return b"%PDF-"

        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.return_value = Response()
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 5, 1)
        self.assertTrue(result["ok"])
        self.assertEqual(result["delivery"], "federated")

    def test_unexposed_range_requires_successful_unranged_fallback(self):
        class Response:
            def __init__(self, status, headers, body):
                self.status, self.headers, self.body = status, headers, body
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def geturl(self): return "https://example.org/book.pdf"
            def read(self, _): return self.body

        partial = Response(206, {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Content-Range": "bytes 0-4/100", "Content-Length": "5"}, b"%PDF-")
        full = Response(200, {"Content-Type": "application/pdf", "Access-Control-Allow-Origin": "*", "Content-Length": "100"}, b"%PDF-1.7")
        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.side_effect = [partial, full]
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 5, 1)
        self.assertEqual(result["delivery"], "external_full_file")
        self.assertTrue(result["fullFileCorsAllowed"])

    def test_manual_transition_cannot_create_verified_state(self):
        script = Path(__file__).with_name("acquisition_queue.py")
        result = subprocess.run([sys.executable, str(script), "transition", "--queue", "unused.json", "--candidate", "x", "--status", "eligible_for_import", "--reason", "test"], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn("Rejected manual transition", result.stderr)

    def test_retry_review_selects_manual_review_candidates(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            batch_path, queue_path = root / "batch.json", root / "queue.json"
            batch_path.write_text(json.dumps({"candidates": [{"providerId": "retry-me", "formats": []}]}))
            record = {"candidateKey": "open_textbook_library:retry-me", "provider": "open_textbook_library", "providerId": "retry-me", "batchPath": str(batch_path), "status": "manual_review_required", "evidence": [], "history": []}
            queue_path.write_text(json.dumps({"candidates": {record["candidateKey"]: record}}))
            args = SimpleNamespace(retry_review=True)
            with patch.object(processor, "process_record", return_value={"candidateKey": record["candidateKey"], "result": "retried"}) as process:
                processor.process_queues([queue_path], args, {}, [], 1)
            process.assert_called_once()

    def test_batch_of_100_is_processed_and_rerun_is_idempotent(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            batch_path, queue_path = root / "batch.json", root / "queue.json"
            candidates = []
            records = {}
            for index in range(100):
                provider_id = str(index)
                candidates.append({
                    "provider": "oapen", "providerId": provider_id,
                    "title": f"Textbook {index}", "year": 2024, "language": ["eng"],
                    "subjects": ["mathematics"], "catalogUrl": f"https://catalog.example/{index}",
                    "license": {"url": "https://creativecommons.org/licenses/by/4.0/"},
                    "formats": [{"type": "application/pdf", "url": f"https://files.example/{index}.pdf", "licenseUri": "https://creativecommons.org/licenses/by/4.0/", "sizeBytes": 100, "checksum": f"{index:032x}", "checksumAlgorithm": "MD5"}],
                })
                key = f"oapen:{provider_id}"
                records[key] = {"candidateKey": key, "provider": "oapen", "providerId": provider_id, "batchPath": str(batch_path), "title": f"Textbook {index}", "status": "rights_verification_pending", "retryCount": 0, "evidence": [], "history": []}
            batch_path.write_text(json.dumps({"candidates": candidates}))
            queue_path.write_text(json.dumps({"candidates": records}))
            args = SimpleNamespace(origin="https://protheuslabs.github.io", probe_bytes=10, timeout=1, max_retries=2, retry_base_seconds=1, remaining_fingerprint_bytes=1000, fingerprint_external=False)
            success_probe = {"ok": True, "delivery": "external_range", "probedBytes": 10, "contentRange": "bytes 0-9/100", "verifiedAt": "2026-01-01T00:00:00+00:00"}
            valid_pdf = {"downloaded": True, "bytes": 100, "sha256": "a" * 64, "md5": "b" * 32, "pageCount": 1, "integrityValidated": True}
            with patch.object(processor, "probe_pdf", return_value=success_probe), patch.object(processor, "validate_pdf_document", return_value=valid_pdf):
                first = processor.process_queues([queue_path], args, {}, [], 100)
                second = processor.process_queues([queue_path], args, {}, [], 100)
            self.assertEqual(len(first), 100)
            self.assertTrue(all(item["result"] == "eligible_for_import" for item in first), first[:3])
            self.assertEqual(second, [])

    def test_multiple_queues_are_globally_prioritized_and_deduplicated(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            queues = []
            for label, license_uri in (("first", ""), ("second", "https://creativecommons.org/licenses/by/4.0/")):
                batch_path = root / f"{label}-batch.json"
                queue_path = root / f"{label}-queue.json"
                candidate = {
                    "provider": "oapen", "providerId": label, "title": label,
                    "license": {"url": license_uri}, "formats": [{"type": "application/pdf", "url": f"https://files.example/{label}.pdf", "licenseUri": license_uri, "sizeBytes": 100, "checksum": "a" * 32, "checksumAlgorithm": "MD5"}],
                }
                batch_path.write_text(json.dumps({"candidates": [candidate]}))
                key = f"oapen:{label}"
                record = {"candidateKey": key, "provider": "oapen", "providerId": label, "batchPath": str(batch_path), "title": label, "status": "rights_verification_pending", "retryCount": 0, "evidence": [], "history": []}
                queue_path.write_text(json.dumps({"candidates": {key: record}}))
                queues.append(queue_path)
            args = SimpleNamespace(origin="https://protheuslabs.github.io", probe_bytes=10, timeout=1, max_retries=2, retry_base_seconds=1, remaining_fingerprint_bytes=1000, fingerprint_external=False)
            valid_pdf = {"downloaded": True, "bytes": 100, "sha256": "a" * 64, "md5": "b" * 32, "pageCount": 1, "integrityValidated": True}
            with patch.object(processor, "probe_pdf", return_value={"ok": True, "delivery": "external_range", "probedBytes": 10, "verifiedAt": "2026-01-01T00:00:00+00:00"}), patch.object(processor, "validate_pdf_document", return_value=valid_pdf):
                result = processor.process_queues(queues, args, {}, [], 1)
            self.assertEqual(result[0]["candidateKey"], "oapen:second")

    def test_rate_limit_retry_after_is_preserved(self):
        from urllib.error import HTTPError
        from email.message import Message

        headers = Message()
        headers["Retry-After"] = "30"
        error = HTTPError("https://example.org/book.pdf", 429, "slow down", headers, None)
        with patch.object(processor, "public_https", return_value=True), patch.object(processor, "provider_rate_limit"), patch.object(processor, "request_opener") as opener:
            opener.return_value.open.side_effect = error
            result = processor.probe_pdf("https://example.org/book.pdf", "https://lycium.protheuslabs.com", 10, 1)
        self.assertEqual(result["retryAfterSeconds"], 30)

    def test_provider_cooldown_skips_new_requests(self):
        with patch.dict(processor.PROVIDER_BACKOFF_UNTIL, {"library.oapen.org": processor.time.monotonic() + 30}), patch.object(processor, "public_https", return_value=True), patch.object(processor, "request_opener") as opener:
            result = processor.probe_pdf("https://library.oapen.org/book.pdf", "https://lycium.protheuslabs.com", 10, 1)
        opener.assert_not_called()
        self.assertEqual(result["category"], "http_429")
        self.assertGreater(result["retryAfterSeconds"], 0)

    def test_oapen_soft_limit_expands_to_complete_pages(self):
        self.assertEqual(harvest_oapen_safe.safe_candidate_limit(5, 1), 100)
        self.assertEqual(harvest_oapen_safe.safe_candidate_limit(96, 1), 100)
        self.assertEqual(harvest_oapen_safe.safe_candidate_limit(101, 2), 200)
        self.assertEqual(harvest_oapen_safe.safe_candidate_limit(96, 3), 300)

    def test_oapen_failed_continuation_restarts_bounded_harvest(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / "batch.json"
            calls = []

            def fake_invoke(target, cap, pages, token):
                calls.append((cap, pages, token))
                if token:
                    return SimpleNamespace(returncode=1, stdout="", stderr="noRecordsMatch")
                target.write_text(json.dumps({"pagesRead": 1, "recordsScanned": 100, "receivedCandidateCount": 89, "candidates": [], "nextResumptionToken": "next"}))
                return SimpleNamespace(returncode=0, stdout="", stderr="")

            stdout = io.StringIO()
            with patch.object(harvest_oapen_safe, "invoke", side_effect=fake_invoke), redirect_stdout(stdout):
                result = harvest_oapen_safe.main(["--out", str(out), "--candidate-target", "96", "--resumption-token", "expired"])
            self.assertEqual(result, 0)
            self.assertEqual(calls, [(200, 2, "expired"), (200, 2, None)])
            self.assertIn("continuationRecovery", json.loads(out.read_text())["harvestPolicy"])


if __name__ == "__main__":
    main()
