#!/usr/bin/env python3
"""Discover scholarly Project Gutenberg titles from the official bulk CSV catalog.

This adapter emits landing-page candidates only. Gutenberg's terms prohibit
large-scale deep links to its hosted ebook files; per-title rights and territory
must be established from the title's RDF/license page before content use.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
from datetime import datetime, timezone
from pathlib import Path

from provider_common import cache_feed, slug, write_json

FEED_URL = "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz"
TERMS_URL = "https://www.gutenberg.org/policy/terms_of_use.html"
DEFAULT_CACHE = Path.home() / ".cache" / "lycium-library"
ACADEMIC_TERMS = (
    "science", "mathemat", "logic", "econom", "philosoph", "biology", "chemistry",
    "physics", "history", "psychology", "education", "literature", "law", "political",
    "medicine", "engineering", "sociology", "geography", "language", "statistics",
)


def normalize_row(row: dict) -> dict | None:
    if row.get("Type") != "Text" or not row.get("Text#") or not row.get("Title"):
        return None
    subjects = [s.strip() for s in (row.get("Subjects") or "").split(";") if s.strip()]
    shelves = [s.strip() for s in (row.get("Bookshelves") or "").split(";") if s.strip()]
    searchable = " ".join([row.get("Title", ""), *subjects, *shelves]).lower()
    if not any(term in searchable for term in ACADEMIC_TERMS):
        return None
    text_id = row["Text#"].strip()
    rdf_url = f"https://www.gutenberg.org/cache/epub/{text_id}/pg{text_id}.rdf"
    landing = f"https://www.gutenberg.org/ebooks/{text_id}"
    return {
        "provider": "project_gutenberg",
        "providerId": text_id,
        "stablePublicationId": f"pg-{text_id}-{slug(row['Title'])}",
        "title": row["Title"].strip(),
        "authors": [x.strip() for x in (row.get("Authors") or "").split(";") if x.strip()],
        "publisher": "Project Gutenberg (digital edition; original publisher unknown)",
        "year": None,
        "language": [row.get("Language")] if row.get("Language") else [],
        "subjects": subjects,
        "bookshelves": shelves,
        "catalogUrl": landing,
        "license": {
            "identifier": "PROJECT_GUTENBERG_TITLE_SPECIFIC",
            "name": "Per-title rights record required; U.S. public-domain status is not presumed internationally",
            "url": rdf_url,
            "review": "manual_review_required",
            "permissions": {"link": True, "displayExternal": "provider_terms_review", "redistribute": None, "adapt": None, "commercial": None, "index": "review", "aiProcessing": "not_assessed"},
        },
        "licenseEvidenceUrl": rdf_url,
        "formats": [],
        "deliveryStatus": "federated_landing_page_only",
        "providerTermsUrl": TERMS_URL,
        "rightsReview": "per_title_and_territory_review",
        "importEligible": False,
        "importBlockers": ["Per-title and territory-specific rights not verified", "Provider terms prohibit large-scale deep-linking to ebook files"],
    }


def discover(limit: int, cache_dir: Path) -> dict:
    feed = cache_feed(FEED_URL, "pg-catalog.csv.gz", cache_dir, ttl_seconds=24 * 60 * 60, max_bytes=25_000_000)
    candidates = []
    scanned = 0
    with gzip.open(feed, "rt", encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            scanned += 1
            item = normalize_row(row)
            if item:
                candidates.append(item)
                if len(candidates) >= limit:
                    break
    return {
        "manifestVersion": "lycium-provider-candidates-v1",
        "provider": "project_gutenberg",
        "feedUrl": FEED_URL,
        "providerTermsUrl": TERMS_URL,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "recordsScanned": scanned,
        "requestedCandidateCount": limit,
        "receivedCandidateCount": len(candidates),
        "candidates": candidates,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=500)
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE)
    args = parser.parse_args()
    if not 1 <= args.limit <= 5_000:
        parser.error("Use --limit between 1 and 5000.")
    result = discover(args.limit, args.cache_dir)
    write_json(args.out, result)
    print(json.dumps({k: result[k] for k in ("provider", "recordsScanned", "receivedCandidateCount")}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
