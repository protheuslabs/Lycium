from __future__ import annotations

from app.source_extraction.contracts import MAX_EXTRACTED_TEXT_CHARS



def _read_text_bytes(data: bytes) -> tuple[str, list[str]]:
    warnings: list[str] = []
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            return data.decode(encoding)[:MAX_EXTRACTED_TEXT_CHARS], warnings
        except UnicodeDecodeError:
            continue
    warnings.append("text_decode_fallback_used")
    return data.decode("utf-8", errors="replace")[:MAX_EXTRACTED_TEXT_CHARS], warnings
