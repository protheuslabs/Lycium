#!/usr/bin/env python3
"""Build reviewable, page-attributed Library text enrichment from an exact PDF edition."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

from pypdf import PdfReader

from library_ingest import normalize_pdf_lines, repair_prose_artifacts, repair_single_letter_spacing


def _clean_text(raw: str) -> str:
    lines = normalize_pdf_lines(raw.splitlines())
    text = "\n".join(lines).strip()
    text = repair_single_letter_spacing(text)
    text = repair_prose_artifacts(text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _extract_pdfjs_pages(pdf_path: Path) -> list[str]:
    web_root = Path(__file__).resolve().parents[2] / "apps" / "lycium-web"
    helper = web_root / "scripts" / "library" / "extractPdfPageText.mjs"
    result = subprocess.run(
        ["node", str(helper), str(pdf_path.resolve())],
        cwd=web_root,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        detail = result.stderr.strip() or result.stdout.strip() or f"exit code {result.returncode}"
        raise RuntimeError(f"PDF.js text extraction failed: {detail[:1000]}")
    try:
        pages = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise RuntimeError("PDF.js extractor returned invalid JSON") from error
    if not isinstance(pages, list) or any(
        not isinstance(page, dict)
        or not isinstance(page.get("text"), str)
        or not isinstance(page.get("textItemCount"), int)
        or not isinstance(page.get("imageObjectCount"), int)
        or not isinstance(page.get("operatorCount"), int)
        for page in pages
    ):
        raise RuntimeError("PDF.js extractor must return page text and rendering diagnostics")
    return pages


def _outline_entries(reader: PdfReader, excluded_pages: set[int]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []

    def visit(items: list[Any], depth: int = 0) -> None:
        for item in items:
            if isinstance(item, list):
                visit(item, depth + 1)
                continue
            try:
                page = reader.get_destination_page_number(item) + 1
            except Exception:
                continue
            title = str(getattr(item, "title", "")).strip()
            if title and page not in excluded_pages:
                entries.append({"title": title, "page": page, "depth": depth})

    try:
        visit(reader.outline)
    except Exception:
        return []
    return sorted(entries, key=lambda entry: (entry["page"], entry["depth"], entry["title"].casefold()))


def build_pdf_index(
    pdf_path: Path,
    *,
    publication_id: str,
    edition_id: str,
    title: str,
    source_url: str,
    attribution: str,
    license_data: dict[str, Any],
    expected_sha256: str,
    expected_page_count: int | None = None,
    excluded_pages: set[int] | None = None,
    minimum_page_chars: int = 30,
    minimum_page_coverage: float = 0.7,
    extractor: str = "pypdf",
) -> dict[str, Any]:
    data = pdf_path.read_bytes()
    actual_hash = hashlib.sha256(data).hexdigest()
    if actual_hash.lower() != expected_sha256.lower():
        raise ValueError(f"PDF SHA-256 mismatch: expected {expected_sha256}, got {actual_hash}")

    reader = PdfReader(pdf_path, strict=False)
    page_count = len(reader.pages)
    if expected_page_count is not None and page_count != expected_page_count:
        raise ValueError(f"PDF page count mismatch: expected {expected_page_count}, got {page_count}")
    if extractor not in {"pypdf", "pdfjs"}:
        raise ValueError(f"Unsupported PDF text extractor: {extractor}")
    pdfjs_pages = _extract_pdfjs_pages(pdf_path) if extractor == "pdfjs" else None
    if pdfjs_pages is not None and len(pdfjs_pages) != page_count:
        raise ValueError(f"PDF.js page count mismatch: expected {page_count}, got {len(pdfjs_pages)}")

    excluded = excluded_pages or set()
    outline = _outline_entries(reader, excluded)
    if not outline:
        outline = [{"title": "Full text", "page": min((page for page in range(1, page_count + 1) if page not in excluded), default=1), "depth": 0}]

    nodes: list[dict[str, Any]] = []
    node_by_outline: dict[int, dict[str, Any]] = {}
    for index, entry in enumerate(outline, start=1):
        node_id = f"{edition_id}-outline-{index:03d}"
        node = {
            "id": node_id,
            "title": entry["title"],
            "kind": "front-matter" if entry["page"] < 15 else "chapter",
            "stableAnchor": f"pdf-page-{entry['page']}",
            "sourcePage": entry["page"],
            "sourceUrl": source_url,
            "attribution": attribution,
            "license": license_data,
            "blocks": [],
            "children": [],
        }
        nodes.append(node)
        node_by_outline[index - 1] = node

    passages: list[dict[str, Any]] = []
    skipped_pages: list[int] = []
    skipped_page_details: list[dict[str, Any]] = []
    indexed_page_count = 0
    extracted_chars = 0
    active_outline_index = -1
    front_matter_node: dict[str, Any] | None = None
    for page_number, page in enumerate(reader.pages, start=1):
        if page_number in excluded:
            continue
        while active_outline_index + 1 < len(outline) and outline[active_outline_index + 1]["page"] <= page_number:
            active_outline_index += 1
        page_diagnostics = pdfjs_pages[page_number - 1] if pdfjs_pages is not None else None
        raw_text = page_diagnostics["text"] if page_diagnostics is not None else page.extract_text()
        text = _clean_text(str(raw_text or ""))
        if len(text) < minimum_page_chars:
            skipped_pages.append(page_number)
            if page_diagnostics is None:
                reason = "insufficient-extracted-text"
            elif page_diagnostics["textItemCount"] == 0 and page_diagnostics["operatorCount"] == 0:
                reason = "blank-page"
            elif page_diagnostics["textItemCount"] == 0 and page_diagnostics["imageObjectCount"] > 0:
                reason = "image-only-page"
            else:
                reason = "low-text-page"
            skipped_page_details.append({
                "page": page_number,
                "reason": reason,
                "textCharacters": len(text),
                "imageObjectCount": page_diagnostics["imageObjectCount"] if page_diagnostics else None,
            })
            continue
        if active_outline_index < 0:
            if front_matter_node is None:
                front_matter_node = {
                    "id": f"{edition_id}-front-matter",
                    "title": "Front matter",
                    "kind": "front-matter",
                    "stableAnchor": f"pdf-page-{page_number}",
                    "sourcePage": page_number,
                    "sourceUrl": source_url,
                    "attribution": attribution,
                    "license": license_data,
                    "blocks": [],
                    "children": [],
                }
                nodes.insert(0, front_matter_node)
            node = front_matter_node
        else:
            node = node_by_outline[active_outline_index]
        anchor = f"pdf-page-{page_number}"
        block_id = f"{node['id']}-page-{page_number:04d}"
        node["blocks"].append({"id": block_id, "type": "paragraph", "text": text, "sourcePage": page_number})
        passages.append({
            "id": f"{edition_id}-page-{page_number}",
            "contentNodeId": node["id"],
            "stableAnchor": anchor,
            "text": text,
            "sourcePage": page_number,
            "sourceUrl": source_url,
            "attribution": attribution,
            "license": license_data,
        })
        indexed_page_count += 1
        extracted_chars += len(text)

    eligible_pages = page_count - len(excluded)
    coverage = indexed_page_count / eligible_pages if eligible_pages else 0
    if not passages:
        raise ValueError("PDF extraction produced no usable page text")
    if coverage < minimum_page_coverage:
        raise ValueError(f"PDF text coverage {coverage:.1%} is below the required {minimum_page_coverage:.1%}")

    return {
        "contractVersion": "library-page-search-index-v1",
        "publicationId": publication_id,
        "editionId": edition_id,
        "sourceDocument": {"title": title, "url": source_url, "sha256": actual_hash, "pageCount": page_count},
        "qualityReport": {
            "status": "review-required",
            "extractor": f"{extractor}+library-ingest-text-cleanup",
            "indexedPageCount": indexed_page_count,
            "eligiblePageCount": eligible_pages,
            "pageCoverage": round(coverage, 4),
            "extractedCharacters": extracted_chars,
            "skippedPages": skipped_pages,
            "skippedPageDetails": skipped_page_details,
            "outlineEntryCount": len(outline),
            "warnings": ["Review page text for layout artifacts before promoting this enrichment."],
        },
        "content": nodes,
        "passages": passages,
    }


def _parse_pages(value: str) -> set[int]:
    return {int(part.strip()) for part in value.split(",") if part.strip()}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--publication-id", required=True)
    parser.add_argument("--edition-id", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--attribution", required=True)
    parser.add_argument("--license-json", type=Path, required=True, help="Structured license metadata JSON")
    parser.add_argument("--expected-sha256", required=True)
    parser.add_argument("--expected-page-count", type=int)
    parser.add_argument("--exclude-pages", default="", help="Comma-separated physical PDF pages to omit")
    parser.add_argument("--extractor", choices=("pypdf", "pdfjs"), default="pypdf", help="Use the existing PDF.js reader text layer when its extraction is more faithful")
    args = parser.parse_args()
    license_data = json.loads(args.license_json.read_text(encoding="utf-8"))
    result = build_pdf_index(
        args.pdf,
        publication_id=args.publication_id,
        edition_id=args.edition_id,
        title=args.title,
        source_url=args.source_url,
        attribution=args.attribution,
        license_data=license_data,
        expected_sha256=args.expected_sha256,
        expected_page_count=args.expected_page_count,
        excluded_pages=_parse_pages(args.exclude_pages),
        extractor=args.extractor,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = result["qualityReport"]
    print(f"Built {len(result['passages'])} page passages across {len(result['content'])} outline nodes; coverage {report['pageCoverage']:.1%}; sha256 {result['sourceDocument']['sha256']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
