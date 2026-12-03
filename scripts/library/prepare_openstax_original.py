#!/usr/bin/env python3
"""Prepare one OpenStax original PDF as a standalone Library publication.

Artifact registration is the required path. PDF bookmarks and page text are
best-effort enrichment and are written only after the artifact-only manifest
has already been produced successfully.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

EXPECTED_SHA256 = "a2637ddf9f3a89f568bfc0af9b9b1f99a02e2ecd811009148145c9fc81bd730f"
PUBLICATION_ID = "openstax-chemistry-2015"
EDITION_ID = "openstax-chemistry-2015-a2637ddf9f3a89f568bfc0af9b9b1f99a02e2ecd811009148145c9fc81bd730f-r1"
BOOK_URL = "https://openstax.org/details/books/chemistry"
REPOSITORY_URL = "https://openlibrary-repo.ecampusontario.ca/jspui/handle/123456789/236"
ATTRIBUTION = (
    "Chemistry by Paul Flowers, Klaus Theopold, Richard Langley, and William R. Robinson. "
    "Copyright © 2015 OpenStax College. Licensed under Creative Commons Attribution 4.0 "
    "International (CC BY 4.0). Required source attribution in the original PDF: "
    "‘Download for free at http://cnx.org/content/col11760/latest/.’ Original PDF provenance: "
    f"{REPOSITORY_URL}. OpenStax names, logos, and marks are not covered by the CC license."
)
LICENSE = {
    "identifier": "CC-BY-4.0",
    "name": "Creative Commons Attribution 4.0 International",
    "url": "https://creativecommons.org/licenses/by/4.0/",
    "attribution": ATTRIBUTION,
    "exceptions": [{
        "scope": "OpenStax names, logos, and marks",
        "note": "These marks are expressly excluded from the book's CC BY 4.0 license; the original artifact is reproduced with its existing marks and without implying endorsement.",
    }],
}


def slug(value: str) -> str:
    value = value.lower().replace("\u00a0", " ")
    return re.sub(r"[^a-z0-9]+", "-", value).strip("-")[:90] or "bookmark"


def artifact_manifest(pdf: Path, output: Path, digest: str, page_count: int | None) -> dict:
    publication = {
        "id": PUBLICATION_ID, "status": "published", "title": "Chemistry (OpenStax)",
        "subtitle": "Atoms First",
        "description": "Complete original 2015 OpenStax Chemistry textbook PDF. The original publication is the primary reading experience; page text and table-of-contents metadata are supplementary search and navigation aids.",
        "publicationType": "textbook",
        "authors": ["Paul Flowers", "Klaus Theopold", "Richard Langley", "William R. Robinson"],
        "publisher": "OpenStax College", "publishedAt": "2015", "subjects": ["Chemistry"],
        "tags": ["general chemistry", "open textbook", "atoms first"], "language": "en",
        "academicLevel": "College and dual enrollment", "sourceUrl": BOOK_URL,
        "license": LICENSE, "editionIds": [EDITION_ID], "isbn": "9781938168390",
        "externalIdentifiers": [{"scheme": "ISBN-13", "value": "9781938168390"}],
    }
    edition = {
        "id": EDITION_ID, "publicationId": PUBLICATION_ID,
        "version": "OpenStax Chemistry, 2015 original PDF", "publishedAt": "2015",
        "importedAt": "reproducible-original-artifact-import", "sourceUrl": REPOSITORY_URL,
        "sourceArtifactSha256": digest, "language": "en", "academicLevel": "College and dual enrollment",
        "status": "published", "originalDocumentRedistributable": True,
        "originalDocumentPath": "acquisitions/openstax-chemistry-2015.pdf",
        "content": [{
            "id": f"{EDITION_ID}-original-document", "stableAnchor": f"{EDITION_ID}-original-document",
            "title": "Original textbook", "kind": "chapter", "sourcePage": 1,
            "sourceUrl": BOOK_URL, "license": LICENSE, "children": [],
        }],
        "assets": [],
        "importReport": {
            "status": "complete", "nodeCount": 1, "passageCount": 0, "assetCount": 1,
            "sourcePageCount": page_count, "textPageCount": 0,
            "warnings": ["Original PDF is canonical. Page text and bookmark navigation are optional enrichments and are generated independently."],
        },
    }
    (output / "acquisitions").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(pdf, output / edition["originalDocumentPath"])
    manifest = {"contractVersion": "library-v1", "publications": [publication], "editions": [edition]}
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    return manifest


def outline_nodes(reader) -> list[dict]:
    counter = 0

    def convert(items):
        nonlocal counter
        output = []
        previous = None
        for item in items:
            if isinstance(item, list):
                if previous is not None:
                    previous["children"] = convert(item)
                continue
            title = " ".join(str(getattr(item, "title", "Contents entry")).split())
            try:
                page = reader.get_destination_page_number(item) + 1
            except Exception:
                continue
            if page < 1 or page > len(reader.pages):
                continue
            counter += 1
            normalized = title.replace("\u00a0", " ")
            lower = normalized.lower()
            kind = "chapter" if lower.startswith("chapter") else "section" if re.match(r"^\d+(?:\.\d+)+\b", normalized) else "front-matter" if any(word in lower for word in ("preface", "acknowledg", "about this")) else "back-matter" if any(word in lower for word in ("appendix", "glossary", "index")) else "subsection"
            node_id = f"{EDITION_ID}-toc-{page}-{counter}-{slug(normalized)}"
            previous = {
                "id": node_id, "stableAnchor": node_id, "title": normalized, "kind": kind,
                "sourcePage": page, "sourceUrl": BOOK_URL, "license": LICENSE, "children": [],
            }
            output.append(previous)
        return output

    return convert(reader.outline)


def enrich(manifest: dict, pdf: Path, output: Path) -> None:
    from pypdf import PdfReader

    reader = PdfReader(str(pdf), strict=False)
    edition = manifest["editions"][0]
    nodes = outline_nodes(reader)
    if not nodes:
        print("PDF has no usable bookmarks; preserving artifact-only import.", file=sys.stderr)
        return
    flat = []

    def flatten(items):
        for node in items:
            flat.append(node)
            flatten(node.get("children", []))

    flatten(nodes)
    by_page = sorted(flat, key=lambda node: node["sourcePage"])
    passages = []
    extraction_failures = 0
    for page_number, page in enumerate(reader.pages, start=1):
        try:
            text = " ".join((page.extract_text() or "").split())
        except Exception as error:
            extraction_failures += 1
            print(f"Page {page_number} text extraction skipped: {error}", file=sys.stderr)
            continue
        if not text:
            continue
        node = next((candidate for candidate in reversed(by_page) if candidate["sourcePage"] <= page_number), flat[0])
        passage_id = f"{EDITION_ID}-page-{page_number}"
        passages.append({
            "id": passage_id, "contentNodeId": node["id"], "stableAnchor": passage_id,
            "text": text, "sourcePage": page_number, "sourceUrl": BOOK_URL,
            "attribution": ATTRIBUTION, "license": LICENSE,
        })
    edition["content"] = nodes
    edition["searchIndexPath"] = "openstax-chemistry-2015-search.json"
    edition["importReport"].update({
        "nodeCount": len(flat), "passageCount": len(passages), "textPageCount": len(passages),
        "sourcePageCount": len(reader.pages),
        "warnings": ["The original PDF remains canonical; bookmark and page-text data are supplementary enrichment.", *([f"Text could not be extracted from {extraction_failures} PDF page(s); the original PDF remains complete and readable."] if extraction_failures else [])],
    })
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    index = {"editionId": edition["id"], "passages": passages}
    (output / edition["searchIndexPath"]).write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Optional enrichment created {len(flat)} bookmark nodes and {len(passages)} searchable page passages.")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--enrich", action="store_true", help="Best-effort PDF bookmarks and searchable page text")
    parser.add_argument("--expected-sha256", default=EXPECTED_SHA256)
    args = parser.parse_args()
    pdf, output = args.pdf.resolve(), args.output.resolve()
    if not pdf.is_file():
        parser.error(f"PDF does not exist: {pdf}")
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    if digest != args.expected_sha256:
        parser.error(f"PDF SHA-256 mismatch: expected {args.expected_sha256}, got {digest}")
    output.mkdir(parents=True, exist_ok=True)
    manifest = artifact_manifest(pdf, output, digest, None)
    print(f"Artifact-only manifest ready: {PUBLICATION_ID}; PDF SHA-256 verified.")
    if args.enrich:
        try:
            enrich(manifest, pdf, output)
        except Exception as error:
            print(f"Optional search/TOC enrichment failed; artifact-only manifest remains usable: {error}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
