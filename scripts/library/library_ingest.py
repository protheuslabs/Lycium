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
_KNOWN_FRAGMENT_REPAIRS = {"lower", "life", "specific", "different", "energy", "matter", "number", "system", "chapter", "section", "between", "important", "example", "because", "through", "without", "another", "product", "process", "property", "chemical", "physical", "solution", "temperature", "pressure", "volume", "electron", "proton", "neutron", "element", "compound", "molecule", "reaction", "equation", "structure", "measurement", "concentration", "calculate", "determine", "consider", "according", "provided", "therefore", "although", "however", "including", "increases", "decreases"}
_KNOWN_JOINED_WORDS = {"international", "different", "number", "chapter", "section", "between", "important", "example", "because", "through", "without", "another", "product", "process", "property", "chemical", "physical", "solution", "temperature", "pressure", "volume", "electron", "proton", "neutron", "element", "compound", "molecule", "reaction", "equation", "structure", "measurement", "concentration", "calculate", "determine", "consider", "provided", "therefore", "although", "however", "including", "increases", "decreases"}
_JOINABLE_LINE_WRAP_WORDS = {"international", "different", "important", "another", "product", "process", "property", "chemical", "physical", "solution", "temperature", "pressure", "volume", "electron", "proton", "neutron", "element", "compound", "molecule", "reaction", "equation", "structure", "measurement", "concentration", "calculate", "determine", "consider", "provided", "therefore", "although", "however", "including", "increases", "decreases"}


def stable_id(prefix: str, source_key: str, length: int = 20) -> str:
    """Return a deterministic identifier from an importer-owned stable key."""
    digest = hashlib.sha256(source_key.encode("utf-8")).hexdigest()[:length]
    return f"{prefix}-{digest}"


def versioned_edition_id(prefix: str, artifact_sha256: str, ingest_revision: int = 1) -> str:
    """Identify an immutable source artifact plus the importer schema revision."""
    if not re.fullmatch(r"[a-f0-9]{64}", artifact_sha256):
        raise ValueError("Edition identity requires a lowercase SHA-256 digest.")
    if not isinstance(ingest_revision, int) or ingest_revision < 1:
        raise ValueError("Ingest revision must be a positive integer.")
    return f"{prefix}-{artifact_sha256}-r{ingest_revision}"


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


def normalize_pdf_lines(lines: list[str]) -> list[str]:
    """Apply conservative, reusable repairs to line-level PDF text."""
    normalized = [normalize_text(line) for line in lines]
    output: list[str] = []
    for line in normalized:
        first, separator, remainder = line.partition(" ")
        if output and output[-1].endswith("-") and first[:1].islower():
            left = output[-1][:-1]
            joined = f"{left}{first}"
            if left.isalpha() and first.isalpha() and joined.casefold() in _JOINABLE_LINE_WRAP_WORDS:
                output[-1] = f"{joined}{separator}{remainder}".rstrip()
                continue
        output.append(line)
    return output


def repeated_page_marginalia(pages: list[list[str]], minimum_count: int = 3) -> set[str]:
    """Find exact lines repeated in the top or bottom two lines of PDF pages."""
    if len(pages) < minimum_count:
        return set()
    counts: dict[str, int] = {}
    for lines in pages:
        edges = {line.strip().casefold() for line in (*lines[:2], *lines[-2:]) if line.strip() and len(line.strip()) > 3}
        for line in edges:
            counts[line] = counts.get(line, 0) + 1
    threshold = max(minimum_count, round(len(pages) * 0.15))
    return {line for line, count in counts.items() if count >= threshold}


def remove_repeated_marginalia(lines: list[str], marginalia: set[str]) -> list[str]:
    """Remove known repeated edge text wherever it occurs on a page."""
    return [line for line in lines if line.strip().casefold() not in marginalia]


def repair_prose_artifacts(value: str) -> str:
    """Repair high-confidence generic prose artifacts, leaving scientific notation alone."""
    text = normalize_text(value)
    if re.search(r"[=+×÷∫√^_<>≤≥≈→⇌⇄±]", text) or re.search(r"\b[A-Z][a-z]?\d|\d(?:\.\d+)?\s*(?:mol|g|kg|mL|L|K|°C|kPa|atm|J|kJ)\b", text):
        return text
    words = text.split(" ")
    merged: list[str] = []
    index = 0
    while index < len(words):
        if index + 1 < len(words) and words[index].islower() and words[index + 1].islower():
            candidate = words[index] + words[index + 1]
            if candidate in _KNOWN_FRAGMENT_REPAIRS:
                merged.append(candidate)
                index += 2
                continue
        token = words[index]
        if token.islower() and token.isalpha() and len(token) >= 7:
            split = next((size for size in (2, 3, 4) if token[:size] in {"the", "and", "for", "with", "from", "this", "that", "into", "over", "under"} and token[size:] in _KNOWN_JOINED_WORDS), None)
            if split:
                merged.extend((token[:split], token[split:]))
                index += 1
                continue
        merged.append(token)
        index += 1
    return " ".join(merged)


def remove_adjacent_duplicate_headings(blocks: list[dict]) -> tuple[list[dict], int]:
    """Drop only exact, adjacent duplicate headings from extraction output."""
    result: list[dict] = []
    removed = 0
    for block in blocks:
        if block.get("type") == "heading" and result and result[-1].get("type") == "heading" and normalize_text(block.get("text", "")).casefold() == normalize_text(result[-1].get("text", "")).casefold():
            removed += 1
            continue
        result.append(block)
    return result, removed


def group_exercise_parts(blocks: list[dict]) -> tuple[list[dict], int]:
    """Attach lettered/roman subquestions to the preceding numbered exercise."""
    result: list[dict] = []
    active: dict | None = None
    attached = 0
    for index, block in enumerate(blocks):
        is_exercise_container = block.get("type") == "exercise" and (block.get("label") or str(block.get("text", "")).strip().casefold() == "check your learning")
        if is_exercise_container:
            if not block.get("text") and index + 1 < len(blocks) and blocks[index + 1].get("type") == "paragraph":
                block["text"] = blocks[index + 1].get("text", "")
                attached += 1
            block.setdefault("questions", [])
            result.append(block)
            active = block
        elif block.get("type") == "exercise-part":
            if active is None:
                previous = result[-1] if result else None
                numbered = re.match(r"^(\d{1,3})[.)]\s+(.+)$", str(previous.get("text", ""))) if previous and previous.get("type") == "paragraph" else None
                if numbered:
                    # A wrapped instruction can evade the prompt classifier;
                    # a numbered prompt immediately followed by labeled parts
                    # is strong structural evidence of the missing parent.
                    previous.update({"type": "exercise", "label": numbered.group(1), "text": numbered.group(2), "questions": []})
                    active = previous
                else:
                    block["type"] = "exercise"
                    block["note"] = "A labeled question part was detected without its numbered parent in the extracted text."
                    block["questions"] = []
                    result.append(block)
                    continue
            label = str(block.get("label", ""))
            question = {"label": label, "text": block.get("text", "")}
            # A single letter (notably c) is overwhelmingly an alphabetic
            # subquestion in textbook exercises. Require multi-character
            # Roman numerals before treating a part as nested.
            if len(label) > 1 and re.fullmatch(r"[ivxlcdm]+", label, re.I) and active["questions"]:
                parent = active["questions"][-1]
                parent.setdefault("children", []).append(question)
            else:
                active["questions"].append(question)
            attached += 1
        else:
            result.append(block)
            if block.get("type") not in {"paragraph", "equation"}:
                active = None
    return result, attached


def searchable_block_text(block: dict) -> str:
    """Build the text indexed for a normalized content block."""
    parts = [block.get("text", ""), block.get("caption", ""), block.get("sourceText", ""), block.get("attribution", "")]
    parts.extend(block.get("items", []))
    def nested_text(items):
        result = []
        for item in items or []:
            if isinstance(item, dict):
                result.append(item.get("text", ""))
                result.extend(nested_text(item.get("children", [])))
            else:
                result.append(str(item))
        return result
    parts.extend(nested_text(block.get("structuredItems", [])))
    parts.extend(nested_text(block.get("questions", [])))
    parts.extend(block.get("headers", []))
    parts.extend(" ".join(row) for row in block.get("rows", []))
    return normalize_text("\n".join(str(part) for part in parts if part))


def passage_from_block(*, edition_id: str, node_id: str, block: dict,
                       source_url: str, attribution: str, license_data: dict,
                       source_page: int | None = None) -> dict | None:
    """Create a stable search passage from a normalized content block."""
    text = searchable_block_text(block)
    if not text or block.get("withheld"):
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


LICENSE_RESTRICTION_RE = re.compile(r"CC\s*BY\s*[- ]?\s*NC\s*[- ]?\s*SA(?:\s*[- ]?\s*\d(?:\.\d)?)?\b", re.I)


def has_restricted_license_marker(value: str) -> bool:
    return bool(LICENSE_RESTRICTION_RE.search(value))


def withheld_block(block: dict, *, reason: str = "Content withheld because the source identifies separate noncommercial/share-alike terms and Lycium redistribution permission is not recorded.") -> dict:
    """Replace marked source material while retaining its stable anchor and page."""
    label = block.get("caption") or block.get("text") or block.get("type", "Content")
    reference = re.search(r"\b(Figure|Table)\s+(\d+(?:\.\d+)?)", label, re.I)
    text = f"{reference.group(1).title()} {reference.group(2)} omitted." if reference else "Source content omitted pending license review."
    return {"id": block["id"], "type": "generic", "text": text, "note": reason, "withheld": True, **({"sourcePage": block["sourcePage"]} if block.get("sourcePage") is not None else {})}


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
        publication["editionIds"] = list(dict.fromkeys([edition["id"], *previous.get("editionIds", [])]))
    manifest["publications"] = [item for item in manifest["publications"] if item.get("id") != publication["id"]] + [publication]
    previous_editions = [item for item in manifest["editions"] if item.get("id") != edition["id"]]
    same_publication = [item for item in previous_editions if item.get("publicationId") == publication["id"]]
    other_publications = [item for item in previous_editions if item.get("publicationId") != publication["id"]]
    manifest["editions"] = [edition, *same_publication, *other_publications]
    write_json(path, manifest)
    return manifest
