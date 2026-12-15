#!/usr/bin/env python3
"""Evidence-gated, resumable processing for existing Library acquisition queues."""

from __future__ import annotations

import argparse
import hashlib
import json
from email.utils import parsedate_to_datetime
import re
import socket
import ssl
import tempfile
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
try:
    from .acquisition_rights import exact_license, pdf_format, recognized_license
    from .acquisition_pdf import fingerprint_pdf as validate_pdf_document
    from .acquisition_resolvers import resolve_provider_document
except ImportError:
    from acquisition_rights import exact_license, pdf_format, recognized_license
    from acquisition_pdf import fingerprint_pdf as validate_pdf_document
    from acquisition_resolvers import resolve_provider_document
PROTECTED_STATES = {
    "document_resolved", "rights_verified", "delivery_verified", "duplicate",
    "eligible_for_import", "imported", "reader_verified",
}
RETRYABLE = {"timeout", "connection", "http_429", "http_5xx", "temporary_dns"}
LAST_PROVIDER_REQUEST: dict[str, float] = {}
PROVIDER_BACKOFF_UNTIL: dict[str, float] = {}


def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(value: datetime | None = None) -> str:
    return (value or now()).isoformat()


def atomic_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    temporary.replace(path)


def public_https(url: str) -> bool:
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            return False
        host = parsed.hostname.lower().rstrip(".")
        if host == "localhost" or host.endswith((".localhost", ".local", ".internal")):
            return False
        try:
            addresses = [socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)]
            for result in addresses:
                ip = __import__("ipaddress").ip_address(result[0][4][0])
                if not ip.is_global:
                    return False
        except socket.gaierror:
            return False
        return True
    except (ValueError, OSError):
        return False


class SafeRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urljoin(req.full_url, newurl)
        if not public_https(target):
            raise URLError("redirect target is not a public HTTPS endpoint")
        return super().redirect_request(req, fp, code, msg, headers, target)


def request_opener():
    return build_opener(SafeRedirects())


def provider_rate_limit(url: str) -> None:
    host = urlsplit(url).hostname or "unknown"
    interval = 1.0 if host.endswith("oapen.org") else 1.5 if "libretexts.org" in host or host.endswith("umn.edu") else 0.25
    elapsed = time.monotonic() - LAST_PROVIDER_REQUEST.get(host, 0)
    if elapsed < interval:
        time.sleep(interval - elapsed)
    LAST_PROVIDER_REQUEST[host] = time.monotonic()


def provider_backoff(url: str) -> int:
    host = urlsplit(url).hostname or "unknown"
    return max(0, int(PROVIDER_BACKOFF_UNTIL.get(host, 0) - time.monotonic()))


def load_batch(path: Path) -> dict[str, dict]:
    data = json.loads(path.read_text())
    candidates = data.get("candidates", [])
    return {str(item.get("providerId")): item for item in candidates if item.get("providerId") is not None}


def source_candidate(record: dict, batch_cache: dict[Path, dict]) -> dict:
    if isinstance(record.get("resolvedCandidate"), dict):
        return record["resolvedCandidate"]
    batch_path = (ROOT / record["batchPath"]).resolve()
    if batch_path not in batch_cache:
        batch_cache[batch_path] = load_batch(batch_path)
    return batch_cache[batch_path].get(str(record.get("providerId")), {})


def probe_pdf(url: str, origin: str, byte_limit: int, timeout: float) -> dict:
    blocked_for = provider_backoff(url)
    if blocked_for:
        return {"ok": False, "category": "http_429", "reason": "provider cooldown after Retry-After", "retryAfterSeconds": blocked_for, "verifiedAt": iso()}
    if not public_https(url):
        return {"ok": False, "category": "invalid_url", "reason": "URL must resolve to a public HTTPS endpoint"}
    provider_rate_limit(url)
    req = Request(url, headers={
        "Range": f"bytes=0-{byte_limit - 1}", "Origin": origin,
        "Accept": "application/pdf,application/octet-stream;q=0.9,*/*;q=0.1",
        "User-Agent": "Lycium-Library-Acquisition/1.0 (+https://lycium.protheuslabs.com/library)",
    })
    started = time.monotonic()
    try:
        with request_opener().open(req, timeout=timeout) as response:
            status = response.status
            final_url = response.geturl()
            if not public_https(final_url):
                return {"ok": False, "category": "invalid_redirect", "reason": "Final URL is not public HTTPS"}
            headers = response.headers
            content_type = headers.get("Content-Type", "").lower()
            cors = headers.get("Access-Control-Allow-Origin") in {"*", origin}
            exposed = {v.strip().lower() for v in headers.get("Access-Control-Expose-Headers", "").split(",")}
            body_limit = byte_limit if status == 206 else min(byte_limit, 1024)
            body = response.read(body_limit)
            content_range = headers.get("Content-Range")
            length = headers.get("Content-Length")
            base = {
                "requestedUrl": url, "finalUrl": final_url, "httpStatus": status,
                "contentType": content_type, "corsAllowed": cors,
                "contentRangeExposed": "content-range" in exposed,
                "contentRange": content_range, "advertisedLength": int(length) if length and length.isdigit() else None,
                "probedBytes": len(body), "elapsedMs": round((time.monotonic() - started) * 1000),
                "verifiedAt": iso(),
            }
            if not body.startswith(b"%PDF-"):
                return {**base, "ok": False, "category": "invalid_document", "reason": "Response prefix is not a PDF signature"}
            if status == 206:
                match = re.fullmatch(r"bytes (\d+)-(\d+)/(\d+|\*)", content_range or "")
                if not match:
                    return {**base, "ok": False, "category": "invalid_content_range", "reason": "206 response lacks valid Content-Range"}
                start, end = int(match.group(1)), int(match.group(2))
                total = int(match.group(3)) if match.group(3) != "*" else None
                expected_end = min(byte_limit, total) - 1 if total else end
                if start != 0 or end != expected_end or len(body) != end - start + 1:
                    return {**base, "ok": False, "category": "invalid_content_range", "reason": "Content-Range does not match requested/returned bytes"}
                if not cors or ("content-range" not in exposed and "*" not in exposed):
                    if cors:
                        fallback = probe_full_file(url, origin, timeout)
                        return {**base, **fallback, "rangeSupported": True, "contentRangeExposed": False}
                    return {**base, "ok": True, "delivery": "federated", "reason": "Verified PDF is readable by the acquisition service but blocked from in-app browser access by CORS"}
                return {**base, "ok": True, "delivery": "external_range", "documentBytes": total}
            if status == 200:
                if cors:
                    return {**base, "ok": True, "delivery": "external_full_file", "reason": "Full-file fetch is browser-readable; range was not honored"}
                return {**base, "ok": True, "delivery": "federated", "reason": "PDF is directly available, but in-app browser CORS is unavailable"}
            return {**base, "ok": False, "category": "http_error", "reason": f"Unexpected HTTP status {status}"}
    except HTTPError as exc:
        category = "http_429" if exc.code == 429 else "http_5xx" if exc.code >= 500 else "http_error"
        retry_after = exc.headers.get("Retry-After") if exc.headers else None
        retry_seconds = None
        if retry_after:
            try:
                retry_seconds = max(0, int(retry_after))
            except ValueError:
                try:
                    retry_seconds = max(0, int((parsedate_to_datetime(retry_after) - now()).total_seconds()))
                except (TypeError, ValueError, OverflowError):
                    retry_seconds = None
        if exc.code == 429:
            host = urlsplit(url).hostname or "unknown"
            PROVIDER_BACKOFF_UNTIL[host] = time.monotonic() + max(retry_seconds or 30, 30)
        return {"ok": False, "category": category, "reason": f"HTTP {exc.code}", "retryAfterSeconds": retry_seconds, "verifiedAt": iso()}
    except (TimeoutError, socket.timeout, ssl.SSLError) as exc:
        return {"ok": False, "category": "timeout", "reason": str(exc) or "request timeout", "verifiedAt": iso()}
    except (URLError, OSError) as exc:
        timeout_error = isinstance(getattr(exc, "reason", None), (TimeoutError, socket.timeout))
        return {"ok": False, "category": "timeout" if timeout_error else "connection", "reason": str(exc), "verifiedAt": iso()}


def probe_full_file(url: str, origin: str, timeout: float) -> dict:
    provider_rate_limit(url)
    req = Request(url, headers={
        "Origin": origin, "Accept": "application/pdf", "User-Agent": "Lycium-Library-Acquisition/1.0",
    })
    try:
        with request_opener().open(req, timeout=timeout) as response:
            final_url = response.geturl()
            cors = response.headers.get("Access-Control-Allow-Origin") in {"*", origin}
            body = response.read(1024)
            if response.status == 200 and public_https(final_url) and cors and body.startswith(b"%PDF-"):
                return {"ok": True, "delivery": "external_full_file", "reason": "Unranged full-file response is browser-readable", "fullFileStatus": 200, "fullFileCorsAllowed": True, "fullFileBytesProbed": len(body), "fullFileVerifiedAt": iso()}
            return {"ok": True, "delivery": "federated", "reason": "Un-ranged browser delivery was not confirmed; retain the authorized provider source link", "fullFileStatus": response.status, "fullFileCorsAllowed": cors, "fullFileBytesProbed": len(body), "fullFileVerifiedAt": iso()}
    except (HTTPError, URLError, OSError, TimeoutError, socket.timeout) as exc:
        return {"ok": True, "delivery": "federated", "reason": f"Un-ranged browser fetch failed; retain the authorized provider source link: {exc}", "fullFileVerifiedAt": iso()}


def duplicate_match(record: dict, source: dict, known: list[dict]) -> tuple[str | None, str | None]:
    identifiers = {str(record.get("provider") or "") + ":" + str(record.get("providerId") or "")}
    for field in ("doi", "isbn"):
        value = source.get(field)
        for item in value if isinstance(value, list) else [value]:
            if item:
                identifiers.add(field + ":" + re.sub(r"[^a-z0-9]", "", str(item).lower()))
    urls = {f.get("url") for f in source.get("formats", []) if f.get("url")}
    title = re.sub(r"\W+", " ", str(source.get("title", "")).lower()).strip()
    for item in known:
        other_ids = {str(item.get("provider", "")) + ":" + str(item.get("providerId", ""))}
        for field in ("doi", "isbn"):
            val = item.get(field)
            for v in val if isinstance(val, list) else [val]:
                if v:
                    other_ids.add(field + ":" + re.sub(r"[^a-z0-9]", "", str(v).lower()))
        other_urls = {f.get("url") for f in item.get("formats", []) if f.get("url")}
        strong = identifiers & other_ids or urls & other_urls
        if strong:
            return str(item.get("candidateKey") or item.get("id") or "exact_identifier_match"), "exact_identifier_or_url"
        other_title = re.sub(r"\W+", " ", str(item.get("title", "")).lower()).strip()
        if title and title == other_title:
            return str(item.get("candidateKey") or item.get("id") or "title_match"), "title_only_review"
    return None, None


def transition(record: dict, status: str, reason: str, evidence: dict | None = None) -> None:
    record["status"] = status
    record["nextAction"] = status
    record["lastAttemptAt"] = iso()
    record["errorCategory"] = None
    record.setdefault("history", []).append({"status": status, "at": iso(), "reason": reason})
    if evidence:
        record.setdefault("evidence", []).append(evidence)


def candidate_priority(record: dict, source: dict) -> tuple:
    year = int(source.get("year") or 0)
    language = source.get("language", [])
    if isinstance(language, str):
        language = [language]
    english = int(any(str(v).lower().startswith("en") for v in language))
    subjects = " ".join(map(str, source.get("subjects", []))).lower()
    academic = int(any(word in subjects for word in ("science", "engineering", "medicine", "mathematics", "education", "computer", "history", "philosophy")))
    fmt = pdf_format(source) or {}
    size = int(fmt.get("sizeBytes") or 0)
    selected = pdf_format(source)
    rights_rank = 0 if exact_license(source, selected)[0] else 1
    direct_pdf_rank = 0 if selected else 1
    return (rights_rank, direct_pdf_rank, -english, -academic, -year, size or 10**12, record.get("candidateKey", ""))


def process_record(record: dict, source: dict, known: list[dict], args) -> dict:
    if not source:
        transition(record, "manual_review_required", "Normalized source candidate missing from referenced batch", {"kind": "source_resolution_error"})
        return {"candidateKey": record["candidateKey"], "result": record["status"]}
    duplicate, duplicate_basis = duplicate_match(record, source, known)
    if duplicate:
        if duplicate_basis == "exact_identifier_or_url":
            record["duplicateOf"] = duplicate
            transition(record, "duplicate", "Strong identifier or canonical URL matches existing publication", {"kind": "duplicate_match", "basis": duplicate_basis, "matchedId": duplicate})
            return {"candidateKey": record["candidateKey"], "result": "duplicate"}
        transition(record, "manual_review_required", "Title-only similarity is not sufficient to declare a duplicate", {"kind": "possible_duplicate", "basis": duplicate_basis, "matchedId": duplicate})
        return {"candidateKey": record["candidateKey"], "result": "possible_duplicate_review"}
    resolution = resolve_provider_document(
        source, opener=request_opener, is_public_https=public_https,
        rate_limit=provider_rate_limit, timeout=args.timeout,
    )
    if resolution:
        record.setdefault("evidence", []).append(resolution["evidence"])
        source = resolution["candidate"]
        if resolution["evidence"].get("verified") or resolution["evidence"].get("documentVerified"):
            record["resolvedCandidate"] = source
    fmt = pdf_format(source)
    if not fmt:
        transition(record, "manual_review_required", "No direct PDF document is listed; landing-page resolution requires review", {"kind": "document_resolution_blocker", "catalogUrl": source.get("catalogUrl"), "verifiedAt": iso()})
        return {"candidateKey": record["candidateKey"], "result": "no_direct_pdf"}
    is_rights_clear, rights_evidence = exact_license(source, fmt)
    if not is_rights_clear:
        transition(record, "manual_review_required", "Exact-edition rights for the selected PDF could not be automatically established", rights_evidence)
        return {"candidateKey": record["candidateKey"], "result": "rights_review"}
    url = fmt.get("url", "")
    if not url.lower().endswith(".pdf") and fmt.get("type", "").lower() not in {"pdf", "application/pdf"}:
        transition(record, "manual_review_required", "Document URL is not identified as PDF by provider metadata", {"kind": "document_resolution_blocker", "url": url, "verifiedAt": iso()})
        return {"candidateKey": record["candidateKey"], "result": "non_pdf_format"}
    record.setdefault("evidence", []).append(rights_evidence)
    transition(record, "rights_verified", "Exact supported license URI matches selected original-document rights URI", rights_evidence)
    resolution = {"kind": "direct_document_url", "url": url, "mimeType": fmt.get("type"), "providerSizeBytes": fmt.get("sizeBytes"), "providerChecksum": fmt.get("checksum"), "checksumAlgorithm": fmt.get("checksumAlgorithm"), "verifiedAt": iso()}
    transition(record, "document_resolved", "Direct PDF URL resolved from the normalized provider record", resolution)
    result = probe_pdf(url, args.origin, args.probe_bytes, args.timeout)
    record.setdefault("evidence", []).append({"kind": "delivery_probe", **result})
    if not result.get("ok"):
        category = result.get("category", "probe_failed")
        record["retryCount"] = int(record.get("retryCount", 0)) + 1
        record["errorCategory"] = category
        if category in RETRYABLE and record["retryCount"] <= args.max_retries:
            delay = max(result.get("retryAfterSeconds") or 0, min(3600, args.retry_base_seconds * (2 ** (record["retryCount"] - 1))))
            record["nextAttemptAt"] = iso(now() + timedelta(seconds=delay))
            transition(record, "temporarily_blocked", result.get("reason", category), {"kind": "retry_schedule", "retryCount": record["retryCount"], "nextAttemptAt": record["nextAttemptAt"]})
        else:
            transition(record, "manual_review_required", result.get("reason", category), {"kind": "probe_failure", "category": category})
        return {"candidateKey": record["candidateKey"], "result": record["status"], "reason": result.get("reason")}
    record["deliveryClassification"] = result["delivery"]
    transition(record, "delivery_verified", "Bounded PDF bytes and delivery behavior verified", result)
    checksum = fmt.get("checksum")
    algorithm = str(fmt.get("checksumAlgorithm", "")).upper()
    file_evidence = result.get("probedBytes", 0) >= 5
    downloaded_ok = False
    if file_evidence:
        if checksum:
            record.setdefault("evidence", []).append({"kind": "provider_document_checksum", "algorithm": algorithm, "value": checksum, "source": "provider metadata", "verifiedAt": iso()})
        downloaded = validate_pdf_document(
            url, int(fmt["sizeBytes"]) if fmt.get("sizeBytes") else None,
            checksum, algorithm, args.remaining_fingerprint_bytes, args.timeout,
            opener=request_opener, is_public_https=public_https, rate_limit=provider_rate_limit,
            expected_pages=source.get("pageCount"),
        )
        if downloaded.get("downloaded"):
            args.remaining_fingerprint_bytes -= downloaded["bytes"]
            downloaded_ok = True
            record.setdefault("evidence", []).append({"kind": "computed_document_fingerprint", **downloaded})
        elif downloaded.get("reason") != "file exceeds remaining integrity-validation budget":
            transition(record, "manual_review_required", "Full-file validation failed despite successful bounded probe", {"kind": "full_file_validation_failure", **downloaded})
            return {"candidateKey": record["candidateKey"], "result": "full_file_validation_review", "reason": downloaded.get("reason")}
    if not file_evidence or not downloaded_ok:
        transition(record, "manual_review_required", "Independent full-file PDF integrity validation is required for import eligibility", {"kind": "fingerprint_blocker", "verifiedAt": iso()})
        return {"candidateKey": record["candidateKey"], "result": "fingerprint_review"}
    # This processor verifies evidence but does not retain/import the downloaded
    # document. Managed delivery is therefore only assigned by the managed
    # acquisition workflow, which checks persistent storage usage and the
    # authorized aggregate cap against the actual destination.
    record["deliveryClassification"] = result["delivery"]
    transition(record, "eligible_for_import", "Exact rights, resolved PDF, bounded delivery, and provider checksum evidence are present", {"kind": "import_eligibility", "delivery": result["delivery"], "verifiedAt": iso()})
    return {"candidateKey": record["candidateKey"], "result": "eligible_for_import", "delivery": result["delivery"]}


def load_known(path: Path | None) -> list[dict]:
    if not path:
        return []
    data = json.loads(path.read_text())
    return data if isinstance(data, list) else data.get("publications", data.get("candidates", []))


def process_queues(paths: list[Path], args, batch_cache: dict[Path, dict], known: list[dict], limit: int) -> list[dict]:
    queues = {path: json.loads(path.read_text()) for path in paths}
    identities: dict[str, tuple[Path, dict]] = {}
    for path, queue in queues.items():
        for record in queue.get("candidates", {}).values():
            if record.get("status") == "duplicate" and not any(e.get("kind") == "duplicate_match" and e.get("basis") == "exact_identifier_or_url" for e in record.get("evidence", [])):
                record["status"] = "manual_review_required"
                record["nextAction"] = "reconcile_duplicate_evidence"
                record.setdefault("history", []).append({"status": "manual_review_required", "at": iso(), "reason": "Prior duplicate state lacked processor-verifiable exact identifier evidence"})
                record.setdefault("evidence", []).append({"kind": "possible_duplicate", "basis": "prior queue state unverified", "verifiedAt": iso()})
            identity = f"{record.get('provider')}:{record.get('providerId')}"
            previous = identities.get(identity)
            if previous:
                record["duplicateOf"] = previous[1].get("candidateKey")
                transition(record, "duplicate", "Repeated stable provider identity in another supplied queue", {"kind": "duplicate_match", "basis": "exact_identifier_or_url", "matchedId": previous[1].get("candidateKey"), "verifiedAt": iso()})
            else:
                identities[identity] = (path, record)
    pending = []
    for path, queue in queues.items():
        for record in queue.get("candidates", {}).values():
            if record.get("status") not in {"discovered", "metadata_normalized", "rights_verification_pending", "document_resolution_pending", "temporarily_blocked"} and not (getattr(args, "retry_review", False) and record.get("status") == "manual_review_required"):
                continue
            due = record.get("nextAttemptAt")
            if due:
                try:
                    if datetime.fromisoformat(due) > now():
                        continue
                except ValueError:
                    pass
            source = source_candidate(record, batch_cache)
            pending.append((candidate_priority(record, source), path, record, source))
    pending.sort(key=lambda row: row[0])
    results = []
    for _, path, record, source in pending[:max(0, limit)]:
        results.append(process_record(record, source, known, args))
        queues[path]["updatedAt"] = iso()
        atomic_json(path, queues[path])
    for path, queue in queues.items():
        queue["updatedAt"] = iso()
        atomic_json(path, queue)
    return results


def main(argv: list[str] | None = None) -> int:
    started = now()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="append", required=True, help="Queue JSON path; repeat for multiple queues")
    parser.add_argument("--manifest", required=True, help="Output import-eligible JSON manifest")
    parser.add_argument("--report", help="Optional execution report path")
    parser.add_argument("--published", help="Known publications JSON for duplicate reconciliation")
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--timeout", type=float, default=15)
    parser.add_argument("--probe-bytes", type=int, default=65536)
    parser.add_argument("--origin", default="https://protheuslabs.github.io")
    parser.add_argument("--retry-review", action="store_true", help="Reprocess manual-review candidates after evidence or metadata is updated")
    parser.add_argument("--max-retries", type=int, default=3)
    parser.add_argument("--retry-base-seconds", type=int, default=60)
    parser.add_argument("--fingerprint-budget-bytes", type=int, default=25 * 1024 * 1024, help="Maximum total full-file bytes to stream and hash during this pass")
    parser.add_argument("--fingerprint-external", action="store_true", help="Also download and hash externally delivered PDFs within the bounded pass budget")
    args = parser.parse_args(argv)
    args.remaining_fingerprint_bytes = max(0, args.fingerprint_budget_bytes)
    batch_cache: dict[Path, dict] = {}
    known = load_known(Path(args.published) if args.published else None)
    paths = [Path(value) if Path(value).is_absolute() else ROOT / value for value in args.queue]
    run_results = process_queues(paths, args, batch_cache, known, args.limit)
    eligible = []
    for path in paths:
        queue = json.loads(path.read_text())
        for record in queue.get("candidates", {}).values():
            if record.get("status") == "eligible_for_import":
                eligible.append({**record, "normalizedCandidate": source_candidate(record, batch_cache)})
    manifest = {"schemaVersion": 1, "manifestType": "lycium.library.verified-import-candidates", "generatedAt": iso(), "processor": "evidence-gated-v1", "candidateCount": len(eligible), "candidates": eligible}
    manifest_path = Path(args.manifest)
    if not manifest_path.is_absolute():
        manifest_path = ROOT / manifest_path
    atomic_json(manifest_path, manifest)
    finished = now()
    report = {"schemaVersion": 1, "startedAt": iso(started), "finishedAt": iso(finished), "processingSeconds": round((finished - started).total_seconds(), 2), "processedCount": len(run_results), "eligibleCount": len(eligible), "results": run_results}
    if args.report:
        report_path = Path(args.report)
        if not report_path.is_absolute():
            report_path = ROOT / report_path
        atomic_json(report_path, report)
    print(json.dumps({"processedCount": len(run_results), "eligibleCount": len(eligible), "manifest": str(manifest_path), "results": run_results}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
