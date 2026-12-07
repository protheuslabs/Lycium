from __future__ import annotations

import hashlib
import re
from datetime import UTC, datetime
from io import BytesIO
from typing import Any, Callable

SOURCE_DOCUMENT_MAP_CONTRACT_VERSION = "source-document-map-v1"

MAX_EVIDENCE_CHUNK_CHARS = 12_000
TEXT_SOURCE_KINDS = {"text", "txt", "markdown", "md", "transcript"}
TEXT_MIME_PREFIXES = ("text/",)
MAX_DOCUMENT_MAP_ENTRIES = 240
HEADING_PATTERN = re.compile(r"^(?:#{1,6}\s*)?(?P<title>[A-Z0-9][A-Za-z0-9 &:/,.'+#()\-]{2,120})$")
NON_COURSE_MAP_TITLES = {
    "abstract",
    "acknowledgements",
    "acknowledgments",
    "author's note",
    "about the book",
    "bibliography",
    "copyright",
    "contents",
    "dedication",
    "glossary",
    "index",
    "preface",
    "references",
    "support our mission",
    "table of contents",
}


class ExtractionError(RuntimeError):
    pass


def utc_timestamp() -> str:
    return datetime.now(UTC).isoformat()


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compact_whitespace(value: str) -> str:
    return re.sub(r"[ \t\r\f\v]+", " ", value).strip()


def document_map_entry(
    *,
    document_id: str,
    order: int,
    title: str,
    level: int,
    path: list[str],
    source: str,
    page: int | None = None,
) -> dict[str, Any]:
    entry: dict[str, Any] = {
        "id": f"{document_id}-map-{order:03d}",
        "title": compact_whitespace(title),
        "level": max(1, level),
        "order": order,
        "path": path,
        "source": source,
    }
    if page is not None:
        entry["location"] = {"page": page}
    return entry


def empty_document_map(document_id: str, *, source_kind: str, strategy: str) -> dict[str, Any]:
    return {
        "contractVersion": SOURCE_DOCUMENT_MAP_CONTRACT_VERSION,
        "documentId": document_id,
        "sourceKind": source_kind,
        "strategy": strategy,
        "entryCount": 0,
        "maxDepth": 0,
        "entries": [],
        "quality": {"status": "empty", "coursePlanningReady": False},
    }


def document_map_from_entries(
    document_id: str,
    *,
    source_kind: str,
    strategy: str,
    entries: list[dict[str, Any]],
    actual_entry_count: int | None = None,
) -> dict[str, Any]:
    limited_entries = entries[:MAX_DOCUMENT_MAP_ENTRIES]
    max_depth = max((int(entry.get("level") or 0) for entry in limited_entries), default=0)
    top_level_count = len([entry for entry in limited_entries if int(entry.get("level") or 0) == 1])
    entry_count = actual_entry_count if actual_entry_count is not None else len(entries)
    return {
        "contractVersion": SOURCE_DOCUMENT_MAP_CONTRACT_VERSION,
        "documentId": document_id,
        "sourceKind": source_kind,
        "strategy": strategy,
        "entryCount": entry_count,
        "storedEntryCount": len(limited_entries),
        "maxDepth": max_depth,
        "entries": limited_entries,
        "truncated": entry_count > len(limited_entries),
        "quality": {
            "status": "usable" if len(limited_entries) >= 3 else "thin" if limited_entries else "empty",
            "coursePlanningReady": top_level_count >= 3 or len(limited_entries) >= 6,
            "topLevelEntryCount": top_level_count,
        },
    }


def pdf_outline_page(reader: Any, item: Any) -> int | None:
    page_number_fn = getattr(reader, "get_destination_page_number", None)
    if not callable(page_number_fn):
        return None
    try:
        page_number = page_number_fn(item)
    except Exception:
        return None
    try:
        return int(page_number) + 1
    except (TypeError, ValueError):
        return None


def document_map_from_pdf_data(
    data: bytes, document_id: str, *, source_kind: str, pdf_reader: Callable[[BytesIO], Any] | None,
) -> dict[str, Any]:
    if pdf_reader is None:
        return empty_document_map(document_id, source_kind=source_kind, strategy="pdf_outline")
    try:
        reader = pdf_reader(BytesIO(data))
    except Exception:
        return empty_document_map(document_id, source_kind=source_kind, strategy="pdf_outline")
    outline = getattr(reader, "outline", None)
    if not isinstance(outline, list):
        return empty_document_map(document_id, source_kind=source_kind, strategy="pdf_outline")

    entries: list[dict[str, Any]] = []

    def walk(items: list[Any], *, depth: int = 0, parent_path: list[str] | None = None) -> None:
        path_prefix = parent_path or []
        last_path = path_prefix
        for item in items:
            if isinstance(item, list):
                walk(item, depth=depth + 1, parent_path=last_path)
                continue
            title = compact_whitespace(str(getattr(item, "title", None) or item or ""))
            if not title:
                continue
            path = [*path_prefix, title]
            entries.append(
                document_map_entry(
                    document_id=document_id,
                    order=len(entries) + 1,
                    title=title,
                    level=depth + 1,
                    path=path,
                    source="pdf_outline",
                    page=pdf_outline_page(reader, item),
                )
            )
            last_path = path

    walk(outline)
    return document_map_from_entries(
        document_id,
        source_kind=source_kind,
        strategy="pdf_outline",
        entries=entries,
    )


def line_looks_like_heading(line: str) -> bool:
    clean = compact_whitespace(line.strip("# "))
    if not clean or len(clean) > 120:
        return False
    lowered = clean.lower().strip(" .:")
    if lowered in NON_COURSE_MAP_TITLES:
        return False
    if clean.endswith((".", "?", "!")):
        return False
    if re.search(r"\b(?:https?://|www\.)", clean, flags=re.IGNORECASE):
        return False
    return bool(HEADING_PATTERN.match(clean)) and len(clean.split()) <= 14


def document_map_from_text(text: str, document_id: str, *, source_kind: str) -> dict[str, Any]:
    entries: list[dict[str, Any]] = []
    current_path: list[str] = []
    for line in text.splitlines():
        raw = line.strip()
        if not raw:
            continue
        markdown_match = re.match(r"^(#{1,6})\s+(.+)$", raw)
        if markdown_match:
            level = len(markdown_match.group(1))
            title = compact_whitespace(markdown_match.group(2).strip())
        else:
            if not line_looks_like_heading(raw):
                continue
            level = 1
            title = compact_whitespace(raw)
        if not title:
            continue
        current_path = [*current_path[: level - 1], title]
        entries.append(
            document_map_entry(
                document_id=document_id,
                order=len(entries) + 1,
                title=title,
                level=level,
                path=current_path,
                source="text_headings",
            )
        )
        if len(entries) >= MAX_DOCUMENT_MAP_ENTRIES:
            break
    return document_map_from_entries(
        document_id,
        source_kind=source_kind,
        strategy="text_headings",
        entries=entries,
    )
