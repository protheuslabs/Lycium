#!/usr/bin/env python3
"""Create and maintain a resumable, auditable queue from normalized candidate batches."""

from __future__ import annotations

import argparse
import json
import os
import re
import tempfile
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

STATUSES = {
    "discovered", "metadata_normalized", "duplicate", "rights_verification_pending",
    "rights_verified", "document_resolution_pending", "document_resolved", "delivery_verified",
    "eligible_for_import", "imported", "reader_verified", "temporarily_blocked",
    "manual_review_required", "ineligible",
}


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalized(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (value or "").casefold()).strip()


def isbn_digits(value: str) -> str:
    return re.sub(r"[^0-9xX]", "", value).upper()


def save_queue(queue_path: Path, queue: dict) -> None:
    queue_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=queue_path.parent, delete=False) as temp:
        json.dump(queue, temp, ensure_ascii=False, indent=2)
        temp.write("\n")
        temp_path = Path(temp.name)
    os.replace(temp_path, queue_path)


def initial_status(candidate: dict, duplicate_of: str | None) -> tuple[str, str]:
    if duplicate_of:
        return "duplicate", "no_action"
    license_data = candidate.get("license") or {}
    license_label = str(license_data.get("name", "")).casefold()
    if license_data.get("identifier") in {None, "UNRESOLVED", "PROJECT_GUTENBERG_TITLE_SPECIFIC"} or candidate.get("licenseReview") or candidate.get("rightsReview"):
        return "rights_verification_pending", "verify_exact_edition_rights"
    if "no rights" in license_label:
        return "manual_review_required", "resolve_public_domain_or_custom_rights"
    if "no derivatives" in license_label or "noderivs" in license_label or "noncommercial" in license_label:
        return "manual_review_required", "evaluate_restrictions_and_federated_option"
    if candidate.get("formats"):
        return "document_resolved", "probe_external_delivery"
    return "document_resolution_pending", "resolve_document_or_federated_landing_page"


def production_match(candidate: dict, published: list[dict]) -> str | None:
    provider = candidate.get("provider", "")
    provider_id = str(candidate.get("providerId", ""))
    title = normalized(candidate.get("title", ""))
    doi = str(candidate.get("doi") or "").casefold()
    isbns = {isbn_digits(x) for x in candidate.get("isbn", []) if isbn_digits(x)} if isinstance(candidate.get("isbn"), list) else ({isbn_digits(candidate["isbn"])} if candidate.get("isbn") else set())
    for publication in published:
        if provider == "open_textbook_library" and publication.get("id", "").startswith(f"otl-{provider_id}-"):
            return publication.get("id")
        if candidate.get("catalogUrl") and candidate["catalogUrl"] == publication.get("sourceUrl"):
            return publication.get("id")
        if doi and doi in json.dumps(publication.get("external_identifiers", publication.get("externalIdentifiers", []))).casefold():
            return publication.get("id")
        pub_isbns = {isbn_digits(str(publication.get("isbn", "")))} if publication.get("isbn") else set()
        for ext in publication.get("external_identifiers", publication.get("externalIdentifiers", [])) or []:
            if str(ext.get("scheme", "")).lower().startswith("isbn"):
                pub_isbns.add(isbn_digits(str(ext.get("value", ""))))
        if isbns.intersection(x for x in pub_isbns if x):
            return publication.get("id")
        if title and title == normalized(publication.get("title", "")):
            return publication.get("id")
    return None


def seed(batch_path: Path, queue_path: Path, published_path: Path | None) -> dict:
    batch = json.loads(batch_path.read_text(encoding="utf-8"))
    published = json.loads(published_path.read_text(encoding="utf-8")) if published_path else []
    if isinstance(published, dict):
        published = published.get("publications", [])
    candidates = batch.get("candidates", batch.get("publications", []))
    existing = json.loads(queue_path.read_text(encoding="utf-8")) if queue_path.exists() else {"schemaVersion": 1, "candidates": {}}
    entries = existing.setdefault("candidates", {})
    added = 0
    duplicates = 0
    for candidate in candidates:
        provider = candidate.get("provider") or batch.get("provider", "unknown")
        provider_id = str(candidate.get("providerId") or candidate.get("id") or "")
        if not provider_id:
            continue
        key = f"{provider}:{provider_id}"
        if key in entries:
            continue
        duplicate_of = production_match(candidate, published)
        status, next_action = initial_status(candidate, duplicate_of)
        entries[key] = {
            "candidateKey": key,
            "provider": provider,
            "providerId": provider_id,
            "batchPath": str(batch_path),
            "title": candidate.get("title"),
            "isbn": candidate.get("isbn"),
            "doi": candidate.get("doi"),
            "catalogUrl": candidate.get("catalogUrl"),
            "license": candidate.get("license"),
            "formats": candidate.get("formats", []),
            "status": status,
            "nextAction": next_action,
            "retryCount": 0,
            "errorCategory": None,
            "lastAttemptAt": None,
            "nextAttemptAt": None,
            "evidence": [],
            "duplicateOf": duplicate_of,
            "history": [{"status": status, "at": now(), "reason": "seeded from normalized provider batch"}],
        }
        added += 1
        duplicates += int(bool(duplicate_of))
    existing["schemaVersion"] = 1
    existing["updatedAt"] = now()
    existing["providerBatch"] = batch_path.name
    save_queue(queue_path, existing)
    return {"added": added, "duplicates": duplicates, "total": len(entries), "path": str(queue_path)}


def transition(queue_path: Path, candidate_key: str, status: str, reason: str, evidence: str | None, error_category: str | None) -> dict:
    if status not in STATUSES:
        raise ValueError(f"Unknown status: {status}")
    queue = json.loads(queue_path.read_text(encoding="utf-8"))
    item = queue["candidates"][candidate_key]
    previous = item["status"]
    item["status"] = status
    item["lastAttemptAt"] = now()
    item["errorCategory"] = error_category
    item["nextAction"] = "retry_after_backoff" if status == "temporarily_blocked" else ("manual_review" if status == "manual_review_required" else status)
    if status == "temporarily_blocked":
        item["retryCount"] += 1
        delay = min(24 * 60, 2 ** min(item["retryCount"], 10))
        item["nextAttemptAt"] = (datetime.now(timezone.utc) + timedelta(minutes=delay)).isoformat()
    else:
        item["nextAttemptAt"] = None
    if evidence:
        item["evidence"].append({"url": evidence, "recordedAt": now()})
    item["history"].append({"status": status, "previousStatus": previous, "at": now(), "reason": reason, "errorCategory": error_category})
    queue["updatedAt"] = now()
    save_queue(queue_path, queue)
    return {"candidateKey": candidate_key, "previousStatus": previous, "status": status, "retryCount": item["retryCount"]}


def report(queue_path: Path) -> dict:
    queue = json.loads(queue_path.read_text(encoding="utf-8"))
    counts = Counter(x["status"] for x in queue.get("candidates", {}).values())
    return {"schemaVersion": queue.get("schemaVersion"), "providerBatch": queue.get("providerBatch"), "total": sum(counts.values()), "byStatus": dict(sorted(counts.items())), "updatedAt": queue.get("updatedAt")}


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    seed_parser = sub.add_parser("seed")
    seed_parser.add_argument("--batch", type=Path, required=True)
    seed_parser.add_argument("--queue", type=Path, required=True)
    seed_parser.add_argument("--published", type=Path)
    set_parser = sub.add_parser("transition")
    set_parser.add_argument("--queue", type=Path, required=True)
    set_parser.add_argument("--candidate", required=True)
    set_parser.add_argument("--status", required=True, choices=sorted(STATUSES))
    set_parser.add_argument("--reason", required=True)
    set_parser.add_argument("--evidence")
    set_parser.add_argument("--error-category")
    report_parser = sub.add_parser("report")
    report_parser.add_argument("--queue", type=Path, required=True)
    args = parser.parse_args()
    if args.command == "seed":
        result = seed(args.batch, args.queue, args.published)
    elif args.command == "transition":
        result = transition(args.queue, args.candidate, args.status, args.reason, args.evidence, args.error_category)
    else:
        result = report(args.queue)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    import sys as _sys

    if len(_sys.argv) > 1 and _sys.argv[1] == "process":
        from acquisition_processor import main as _process_main

        raise SystemExit(_process_main(_sys.argv[2:]))
    if len(_sys.argv) > 1 and _sys.argv[1] == "transition":
        _protected = {
            "document_resolved", "rights_verified", "delivery_verified",
            "duplicate", "eligible_for_import", "imported", "reader_verified",
        }
        try:
            _status = _sys.argv[_sys.argv.index("--status") + 1]
        except (ValueError, IndexError):
            _status = ""
        if _status in _protected:
            print(f"Rejected manual transition to evidence-backed state: {_status}", file=__import__("sys").stderr)
            raise SystemExit(2)
    if len(_sys.argv) > 1 and _sys.argv[1] == "process":
        from acquisition_processor import main as _process_main

        raise SystemExit(_process_main(_sys.argv[2:]))
    raise SystemExit(main())

