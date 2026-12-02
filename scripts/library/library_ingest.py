"""Format-neutral helpers for normalizing imported Library content.

Format adapters (PDF, EPUB, HTML, and future structured sources) retain their
own parsing rules and emit the same Lycium block and passage contracts.
"""

from __future__ import annotations

import hashlib
import unicodedata
import re
import json
from pathlib import Path
from pathlib import PurePosixPath
import shutil


_SEPARABLE_COMMON_WORDS = {"bythe": "by the", "ofthe": "of the", "tothe": "to the", "inthe": "in the", "onthe": "on the", "atthe": "at the", "forthe": "for the", "withthe": "with the", "andthe": "and the"}
_REPAIRABLE_A_WORDS = {"about", "above", "across", "again", "agree", "almost", "alone", "along", "already", "also", "although", "always", "among", "amount", "another", "anyone", "anyway", "appear", "around", "away"}
_COMMON_FRAGMENT_WORDS = {"am", "an", "and", "all", "are", "as", "at", "be", "by", "can", "do", "each", "end", "even", "ever", "he", "had", "has", "if", "in", "is", "it", "me", "my", "no", "not", "of", "oil", "on", "one", "or", "our", "out", "own", "so", "the", "to", "up", "us", "use", "was", "we"}
_COMMON_CONTINUATIONS = {"a", "an", "and", "are", "as", "at", "be", "by", "can", "for", "from", "had", "has", "have", "he", "in", "into", "is", "it", "may", "must", "of", "on", "or", "should", "the", "to", "was", "were", "will", "with", "would"}


def stable_id(prefix: str, source_key: str, length: int = 20) -> str:
    """Return a deterministic identifier from an importer-owned stable key."""
    digest = hashlib.sha256(source_key.encode("utf-8")).hexdigest()[:length]
    return f"{prefix}-{digest}"


def normalize_text(value: str) -> str:
    """Normalize extraction noise without altering scientific characters."""
    text = unicodedata.normalize("NFC", value).replace("\x00", "").replace("\u00ad", "")
    return re.sub(r"\s+", " ", text).strip()


def repair_single_letter_spacing(value: str) -> str:
    """Join unambiguous single-letter PDF text fragments, preserving common words."""
    text = normalize_text(value)
    if re.search(r"[=+×÷∫√^_<>]", text):
        return text
    pieces = text.split(" ")
    result: list[str] = []
    index = 0
    while index < len(pieces):
        current = pieces[index]
        if index + 1 < len(pieces) and len(current) == 1 and current.islower() and pieces[index + 1].isalpha():
            following = pieces[index + 1]
            combined = current + following
            if combined in _SEPARABLE_COMMON_WORDS:
                result.extend(_SEPARABLE_COMMON_WORDS[combined].split())
                index += 2
                continue
            if combined in _COMMON_FRAGMENT_WORDS:
                result.append(combined)
                index += 2
                continue
            if current == "a" and combined not in _REPAIRABLE_A_WORDS:
                pass
            elif current == "i" or (current != "a" and following.lower() in _COMMON_CONTINUATIONS):
                pass
            else:
                result.append(combined)
                index += 2
                continue
        result.append(current)
        index += 1
    return " ".join(result)


def searchable_block_text(block: dict) -> str:
    """Build the text indexed for a normalized content block."""
    parts = [block.get("text", ""), block.get("caption", ""), block.get("sourceText", ""), block.get("attribution", "")]
    parts.extend(block.get("items", []))
    parts.extend(block.get("headers", []))
    parts.extend(" ".join(row) for row in block.get("rows", []))
    return normalize_text("\n".join(str(part) for part in parts if part))


def passage_from_block(*, edition_id: str, node_id: str, block: dict,
                       source_url: str, attribution: str, license_data: dict,
                       source_page: int | None = None) -> dict | None:
    """Create a stable search passage from a normalized content block."""
    text = searchable_block_text(block)
    if not text:
        return None
    block_id = str(block["id"])
    passage_id = stable_id("passage", f"{edition_id}:{node_id}:{block_id}")
    passage = {
        "id": passage_id,
        "contentNodeId": node_id,
        "stableAnchor": block_id,
        "text": text,
        "sourceUrl": source_url,
        "attribution": attribution,
        "license": license_data,
    }
    if source_page is not None:
        passage["sourcePage"] = source_page
    return passage


def write_json(path: Path, payload: dict, *, indent: int | None = 2) -> None:
    """Write a complete JSON artifact atomically."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=indent) + "\n", "utf-8")
    temporary.replace(path)


def copy_source_document(source_path: Path, output_dir: Path, relative_path: str) -> str:
    """Copy an approved original document into Lycium-controlled storage."""
    normalized = PurePosixPath(relative_path)
    if normalized.is_absolute() or ".." in normalized.parts:
        raise ValueError("Original document path must remain within Library storage.")
    destination = output_dir.joinpath(*normalized.parts)
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source_path, destination)
    return normalized.as_posix()


def merge_manifest(output_dir: Path, publication: dict, edition: dict) -> dict:
    """Replace one publication/edition while retaining every other catalog item."""
    path = output_dir / "manifest.json"
    manifest = json.loads(path.read_text("utf-8")) if path.exists() else {"contractVersion": "library-v1", "publications": [], "editions": []}
    previous = next((item for item in manifest["publications"] if item.get("id") == publication["id"]), None)
    if previous:
        publication["editionIds"] = list(dict.fromkeys([*previous.get("editionIds", []), edition["id"]]))
    manifest["publications"] = [item for item in manifest["publications"] if item.get("id") != publication["id"]] + [publication]
    manifest["editions"] = [item for item in manifest["editions"] if item.get("id") != edition["id"]] + [edition]
    write_json(path, manifest)
    return manifest
