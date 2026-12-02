#!/usr/bin/env python3
"""Deterministically normalize the LOUIS General Chemistry PDF into Library JSON.

The original PDF remains an acquisition artifact outside the public site. This
import extracts text and page references into Lycium-owned section shards. PDF
figures are not copied because the source specifies asset-level exceptions.
Requires pypdf (installed in the import environment only).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

from pypdf import PdfReader
from library_ingest import copy_source_document, group_exercise_parts, has_restricted_license_marker, merge_manifest, normalize_pdf_lines, passage_from_block, remove_adjacent_duplicate_headings, remove_repeated_marginalia, repair_prose_artifacts, repair_single_letter_spacing, repeated_page_marginalia, searchable_block_text, versioned_edition_id, withheld_block, write_json

SOURCE_CONFIG = json.loads((Path(__file__).parent / "source-configs" / "louis-general-chemistry-2022.json").read_text("utf-8"))
BOOK_URL = SOURCE_CONFIG["sourceUrl"]
PUBLICATION_ID = SOURCE_CONFIG["publicationId"]
EDITION_ID_PREFIX = SOURCE_CONFIG["editionId"]
INGEST_REVISION = SOURCE_CONFIG.get("ingestRevision", 1)
ID_PREFIX = SOURCE_CONFIG["idPrefix"]
ATTRIBUTION = SOURCE_CONFIG["attribution"]
LICENSE = SOURCE_CONFIG["license"]
PUBLICATION_METADATA = SOURCE_CONFIG["publication"]
EDITION_METADATA = SOURCE_CONFIG["edition"]
CHAPTERS = [(item["number"], item["title"], [(section["code"], section["title"]) for section in item["sections"]]) for item in SOURCE_CONFIG["chapters"]]
CHAPTER_TITLES = {number: title for number, title, _ in CHAPTERS}
SECTION_TITLES = {code: title for _, _, sections in CHAPTERS for code, title in sections}
APPENDICES = SOURCE_CONFIG["appendices"]
FRONT_MATTER_ID = f"{ID_PREFIX}-front-matter"
BACK_MATTER_ID = f"{ID_PREFIX}-back-matter"
APPENDICES_ID = f"{ID_PREFIX}-appendices"


def stable_id(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:20]


def normalized_lines(text: str, repeated_marginalia: set[str] | None = None) -> list[str]:
    text = unicodedata.normalize("NFC", text).replace("\x00", "")
    lines = []
    for raw in normalize_pdf_lines(text.splitlines()):
        line = repair_prose_artifacts(repair_single_letter_spacing(re.sub(r"\s+", " ", raw).strip()))
        if not line:
            if lines and lines[-1] != "":
                lines.append("")
            continue
        if re.search(r"KEY TERMS,\s*KEY EQUATIONS,\s*SUMMARIES,\s*AND EXERCISES\s*\(CHAPTER\s+\d+\)", line, re.I):
            continue
        if re.match(r"^(?:\d+\s*\|\s*)?.+\|\s*(?:CHAPTER|PREFACE|APPENDIX|KEY TERMS).+\|?\s*(?:[ivxlcdm]+|\d+)\s*$", line, re.I):
            continue
        if re.match(r"^https?://(?:chem\.)?libretexts\.org/@go/page/", line, re.I):
            continue
        if line == "OpenStax":
            continue
        if re.match(r"^This page titled .+ is shared under a .+ license", line, re.I):
            continue
        lines.append(line)
    if repeated_marginalia:
        lines = remove_repeated_marginalia(lines, repeated_marginalia)
    while lines and lines[-1] == "":
        lines.pop()
    return lines


def is_contents_page(text: str) -> bool:
    """Identify printed TOC pages so their entries never become chapter prose."""
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines() if line.strip()]
    if not lines:
        return False
    if any(re.fullmatch(r"(?:TABLE OF )?CONTENTS", line, re.I) for line in lines[:4]):
        return True
    toc_entries = 0
    for index, line in enumerate(lines[:-1]):
        if line.casefold() == "openstax" and re.fullmatch(r"\d{1,4}", lines[index + 1]):
            toc_entries += 1
    return toc_entries >= 2


def classify_block(text: str, page_number: int, node_id: str, index: int) -> dict:
    clean = " ".join(text.split())
    lower = clean.lower()
    block_id = f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}') }"
    figure = re.match(r"^figure\s+(\d+(?:\.\d+)?)\s*(.*)$", clean, re.I)
    if figure:
        source_match = re.search(r"\bBy:\s*(.*)$", clean, re.I)
        caption = clean[:source_match.start()].rstrip() if source_match else clean
        result = {"id": block_id, "type": "figure", "caption": caption, "sourcePage": page_number, "note": "Figure caption retained. Its source image is omitted because asset-level reuse rights have not been individually verified."}
        if source_match:
            result["attribution"] = source_match.group(1).strip()
        return result
    table = re.match(r"^table\s+(\d+(?:\.\d+)?)\s*(.*)$", text.strip().splitlines()[0], re.I)
    if table:
        table_lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
        return {"id": block_id, "type": "table", "caption": f"Table {table.group(1)} {table.group(2)}".strip(), "headers": [], "rows": [], "sourceText": "\n".join(table_lines[1:]), "sourcePage": page_number, "note": "Table text was extracted from PDF reading order; cell boundaries may need editorial correction."}
    if re.match(r"^example\s+\d+(?:\.\d+)?\b", clean, re.I):
        return {"id": block_id, "type": "worked-example", "text": clean, "sourcePage": page_number}
    if re.match(r"^(?:solution|answer:?)\b", clean, re.I):
        return {"id": block_id, "type": "solution", "text": clean, "sourcePage": page_number}
    if re.match(r"^check your learning\b", clean, re.I):
        return {"id": block_id, "type": "exercise", "text": clean, "sourcePage": page_number}
    if re.match(r"^by the end of this (?:section|module), you will be able to:?", clean, re.I):
        return {"id": block_id, "type": "learning-objectives", "text": clean, "sourcePage": page_number}
    numbered_question = re.match(r"^(\d{1,3})[.)]\s+(.*)$", clean)
    exercise_prompt = re.match(r"^(?:what|how|why|calculate|determine|find|write|explain|describe|predict|balance|identify|list|compare|classify|using|for each|consider|if|given|based on|refer to|show|construct|estimate|state|draw|name|select|compute|evaluate|express|give|visit)\b", numbered_question.group(2), re.I) if numbered_question else None
    if numbered_question and ("?" in numbered_question.group(2) or exercise_prompt):
        return {"id": block_id, "type": "exercise", "label": numbered_question.group(1), "text": numbered_question.group(2), "questions": [], "sourcePage": page_number}
    subquestion = re.match(r"^\(?([a-z]|[ivxlcdm]+)[.)]\s+(.*)$", clean, re.I)
    if subquestion:
        if re.search(r";\s*\(?[a-z][.)]", subquestion.group(2), re.I) or re.match(r"(?:answer\s+is|is\s+\d|[-+]?\d+(?:\.\d+)?)", subquestion.group(2), re.I):
            return {"id": block_id, "type": "solution", "text": clean, "sourcePage": page_number}
        return {"id": block_id, "type": "exercise-part", "label": subquestion.group(1), "text": subquestion.group(2), "sourcePage": page_number}
    bullet = re.match(r"^[•▪◦-]\s*(.+)$", clean)
    if bullet:
        return {"id": block_id, "type": "list", "text": clean, "items": [bullet.group(1)], "sourcePage": page_number}
    alpha = re.sub(r"[^A-Za-z]", "", clean)
    if len(clean) < 120 and len(alpha) >= 5 and alpha.isupper():
        return {"id": block_id, "type": "heading", "text": clean, "level": 3, "sourcePage": page_number}
    if clean.lower() in {"solution", "check your learning", "answer", "answers", "learning objectives", "chapter outline", "key terms", "key equations", "summary", "exercises"} or re.match(r"^(?:Exercises\s+)?\d+\.\d+\s+[A-Z][a-z].{1,}$", clean):
        return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "heading", "text": clean, "level": 3, "sourcePage": page_number}
    if len(clean) < 180 and (" = " in clean or re.search(r"(?:→|⇌|\b(?:mol|g|kg|m/s|kJ|kPa)\b).{0,45}=", clean)):
        return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "equation", "text": clean, "sourcePage": page_number}
    return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "paragraph", "text": clean, "sourcePage": page_number}


def page_paragraphs(lines: list[str]) -> list[str]:
    paragraphs: list[str] = []
    current: list[str] = []
    in_table = False
    in_figure_caption = False
    exercise_heading_pending = False
    for line in lines:
        exercise_heading = re.match(r"^(Exercises\s+\d+(?:\.\d+)?\s+.+?)\s+(\d{1,3})[.)]\s+(.+)$", line, re.I)
        if exercise_heading:
            if current:
                paragraphs.append(" ".join(current))
                current = []
            paragraphs.append(exercise_heading.group(1))
            exercise_text = f"{exercise_heading.group(2)}. {exercise_heading.group(3)}"
            # PDF extraction often collapses an exercise heading and several
            # numbered prompts onto one line. Split only when the next token
            # looks like a known question instruction, not an arbitrary number.
            prompt = r"(?:what|how|why|calculate|determine|find|write|explain|describe|predict|balance|identify|list|compare|classify|using|consider|if|given|refer|show|construct|estimate|state|draw|name|select|compute|evaluate|which|where|when|give|indicate|express|visit)\b"
            starts = list(re.finditer(rf"(?<!\d)(\d{{1,3}})[.)]\s+(?={prompt})", exercise_text, re.I))
            if starts:
                for index, match in enumerate(starts):
                    end = starts[index + 1].start() if index + 1 < len(starts) else len(exercise_text)
                    paragraphs.append(exercise_text[match.start():end].strip())
            else:
                paragraphs.append(exercise_text)
            in_table = False
            in_figure_caption = False
            continue
        if re.fullmatch(r"Exercises", line, re.I):
            if current:
                paragraphs.append(" ".join(current))
                current = []
            paragraphs.append(line)
            exercise_heading_pending = True
            continue
        section_exercise = re.match(r"^(\d+\.\d+\s+.+?)\s+(\d{1,3})[.)]\s+(.+)$", line) if exercise_heading_pending else None
        if section_exercise:
            paragraphs.append(section_exercise.group(1))
            exercise_text = f"{section_exercise.group(2)}. {section_exercise.group(3)}"
            prompt = r"(?:what|how|why|calculate|determine|find|write|explain|describe|predict|balance|identify|list|compare|classify|using|consider|if|given|refer|show|construct|estimate|state|draw|name|select|compute|evaluate|which|where|when|give|indicate|express|visit)\b"
            starts = list(re.finditer(rf"(?<!\d)(\d{{1,3}})[.)]\s+(?={prompt})", exercise_text, re.I))
            if starts:
                paragraphs.extend(exercise_text[match.start():(starts[index + 1].start() if index + 1 < len(starts) else len(exercise_text))].strip() for index, match in enumerate(starts))
            else:
                paragraphs.append(exercise_text)
            exercise_heading_pending = False
            continue
        if exercise_heading_pending and line.strip():
            exercise_heading_pending = False
        if re.fullmatch(r"(?:\d{1,3}[.)]|\(?[a-z][.)]?)", line, re.I):
            if current:
                paragraphs.append("\n".join(current) if in_table else " ".join(current))
            current = [line]
            in_table = False
            in_figure_caption = False
            continue
        if re.match(r"^\d{1,3}[.)]\s+", line):
            prompt = r"(?:what|how|why|calculate|determine|find|write|explain|describe|predict|balance|identify|list|compare|classify|using|consider|if|given|refer|show|construct|estimate|state|draw|name|select|compute|evaluate|which|where|when|give|indicate|express|visit)\b"
            starts = list(re.finditer(rf"(?<!\d)(\d{{1,3}})[.)]\s+(?={prompt})", line, re.I))
            if len(starts) > 1:
                if current:
                    paragraphs.append(" ".join(current))
                    current = []
                prefix = line[:starts[0].start()].strip()
                if prefix:
                    paragraphs.append(prefix)
                for index, match in enumerate(starts):
                    end = starts[index + 1].start() if index + 1 < len(starts) else len(line)
                    paragraphs.append(line[match.start():end].strip())
                continue
        if not line:
            if current:
                paragraphs.append("\n".join(current) if in_table else " ".join(current))
                current = []
            in_table = False
            in_figure_caption = False
            continue
        if in_figure_caption:
            if re.match(r"^By:\s*", line, re.I):
                current.append(line)
                paragraphs.append(" ".join(current))
                current = []
                in_figure_caption = False
                continue
            completed_caption = bool(re.search(r"[.!?][\"')\]]?$", " ".join(current)))
            is_figure_continuation = bool(re.match(r"^\([a-z]\)\s", line))
            if completed_caption and not is_figure_continuation and line[:1].isupper():
                paragraphs.append(" ".join(current))
                current = []
                in_figure_caption = False
            else:
                current.append(line)
                if re.search(r"\bBy:\s*", " ".join(current), re.I):
                    paragraphs.append(" ".join(current))
                    current = []
                    in_figure_caption = False
                continue
        if in_table:
            if re.match(r"^Table\s+\d+(?:\.\d+)?\b", line, re.I):
                paragraphs.append("\n".join(current))
                current = [line]
                continue
            if re.match(r"^(?:The |It |For example|Every day|Compounds containing|Atoms are|As will be|This |These |When |Because |In this |Neutral atoms)", line) and len(line) > 35:
                paragraphs.append("\n".join(current))
                current = [line]
                in_table = False
                continue
            current.append(line)
            continue
        # Keep table source rows together; ordinary content is still reflowed.
        if re.match(r"^Table\s+\d+(?:\.\d+)?\b", line, re.I):
            if current:
                paragraphs.append(" ".join(current))
            current = [line]
            in_table = True
            continue
        # Standalone section labels and numbered/bulleted items retain their own block.
        is_figure_or_table = re.match(r"^(?:Figure|Table)\s+\d+(?:\.\d+)?\b", line, re.I)
        if re.match(r"^Figure\s+\d+(?:\.\d+)?\b", line, re.I):
            if current:
                paragraphs.append(" ".join(current))
            current = [line]
            in_figure_caption = True
            continue
        is_label = bool(is_figure_or_table or re.match(r"^(?:[•▪◦-]|\d{1,3}[.)]|\(?[a-z][.)])\s", line, re.I) or (len(line) < 120 and (re.match(r"^(?:Example|Solution|Answer|Answers|Exercises|Check Your Learning|Learning Objectives|Chapter Outline|By the end of this)\b", line, re.I) or (len(re.sub(r"[^A-Za-z]", "", line)) >= 5 and re.sub(r"[^A-Za-z]", "", line).isupper()))))
        if is_label and current:
            paragraphs.append(" ".join(current))
            current = []
        current.append(line)
        if is_label:
            paragraphs.append(" ".join(current))
            current = []
    if current:
        paragraphs.append("\n".join(current) if in_table else " ".join(current))
    return [paragraph.strip() for paragraph in paragraphs if paragraph.strip()]


def import_pdf(pdf_path: Path, output: Path) -> dict:
    if not pdf_path.is_file():
        raise ValueError(f"Source PDF does not exist: {pdf_path}")
    artifact_sha = hashlib.sha256()
    with pdf_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            artifact_sha.update(chunk)
    artifact_hash = artifact_sha.hexdigest()
    edition_id = versioned_edition_id(EDITION_ID_PREFIX, artifact_hash, INGEST_REVISION)
    ID_PREFIX = f"{SOURCE_CONFIG['idPrefix']}-{artifact_hash}-r{INGEST_REVISION}"
    FRONT_MATTER_ID = f"{ID_PREFIX}-front-matter"
    BACK_MATTER_ID = f"{ID_PREFIX}-back-matter"
    APPENDICES_ID = f"{ID_PREFIX}-appendices"
    reader = PdfReader(str(pdf_path), strict=False)
    if reader.is_encrypted:
        raise ValueError("Encrypted source PDFs are not supported.")

    chapter_nodes: dict[int, dict] = {}
    section_nodes: dict[str, dict] = {}
    for number, title, sections in CHAPTERS:
        chapter_id = f"{ID_PREFIX}-chapter-{number}"
        children = []
        for code, section_title in sections:
            node_id = f"{ID_PREFIX}-section-{code.replace('.', '-') }"
            node = {"id": node_id, "stableAnchor": node_id, "title": f"{code} {section_title}", "kind": "section", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{edition_id}/sections/{node_id}.json", "children": []}
            section_nodes[code] = {"node": node, "blocks": []}
            children.append(node)
        intro_id = f"{ID_PREFIX}-chapter-{number}-intro"
        intro = {"id": intro_id, "stableAnchor": intro_id, "title": f"Chapter {number} introduction and chapter resources", "kind": "subsection", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{edition_id}/sections/{intro_id}.json", "children": []}
        chapter = {"id": chapter_id, "stableAnchor": chapter_id, "title": f"Chapter {number}: {title}", "kind": "chapter", "sourceUrl": BOOK_URL, "license": LICENSE, "children": [intro, *children]}
        chapter_nodes[number] = {"node": chapter, "intro": {"node": intro, "blocks": []}}

    front = {"id": FRONT_MATTER_ID, "stableAnchor": FRONT_MATTER_ID, "title": "Front matter", "kind": "front-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{edition_id}/sections/{FRONT_MATTER_ID}.json", "children": []}
    front_blocks = []
    appendix_nodes = []
    appendix_by_letter = {}
    for letter, title in zip("ABCDEFGHIJKLM", APPENDICES):
        node_id = f"{ID_PREFIX}-appendix-{letter.lower()}"
        node = {"id": node_id, "stableAnchor": node_id, "title": f"Appendix {letter}: {title}", "kind": "back-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{edition_id}/sections/{node_id}.json", "children": []}
        appendix_nodes.append(node)
        appendix_by_letter[letter] = {"node": node, "blocks": []}
    misc_node = {"id": BACK_MATTER_ID, "stableAnchor": BACK_MATTER_ID, "title": "Acknowledgments and back matter", "kind": "back-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{edition_id}/sections/{BACK_MATTER_ID}.json", "children": []}
    misc_blocks = []

    current_bucket = ("front", None)
    scanned_pages = 0
    contents_pages = 0
    empty_pages = []
    figure_captions = 0
    assets = []
    asset_bytes = {}
    raw_pages: list[str | None] = []
    extraction_warnings: list[int] = []
    for page_number, page in enumerate(reader.pages, start=1):
        try:
            raw_pages.append(page.extract_text() or "")
        except Exception:
            raw_pages.append(None)
            extraction_warnings.append(page_number)
    page_line_sets = [(raw or "").splitlines() for raw in raw_pages if raw is not None]
    repeated_marginalia = repeated_page_marginalia(page_line_sets)
    warnings = ["PDF text extraction cannot reliably preserve bold, italic, underlined styling, or exact mathematical layout; review the corresponding source page where these affect meaning."]
    if repeated_marginalia:
        warnings.append(f"Removed {len(repeated_marginalia)} exact repeated page-edge header/footer strings using the shared PDF normalizer.")
    if extraction_warnings:
        warnings.append(f"Could not extract text from PDF pages: {', '.join(map(str, extraction_warnings[:30]))}{'…' if len(extraction_warnings) > 30 else ''}.")
    restricted_content_count = 0
    for page_index, page in enumerate(reader.pages):
        page_number = page_index + 1
        raw = raw_pages[page_index]
        if raw is None:  # A corrupt page must not silently erase the rest of the book.
            empty_pages.append(page_number)
            continue
        if "\ufffd" in raw or re.search(r"\b(?:cid|glyph)\s*\d+", raw, re.I):
            warnings.append(f"Possible character or mathematical-glyph extraction loss on PDF page {page_number}; source-page review is recommended.")
        lines = normalized_lines(raw, repeated_marginalia)
        if not lines:
            empty_pages.append(page_number)
            continue
        scanned_pages += 1
        if is_contents_page(raw):
            contents_pages += 1
            continue
        head = " ".join(lines[:8])
        chapter_match = re.search(r"(?:CHAPTER\s+)([1-9])\s*:\s*", head, re.I)
        if chapter_match:
            current_bucket = ("intro", int(chapter_match.group(1)))
        appendix_match = re.search(r"APPENDIX\s+([A-M])\s*[–\-:]\s*", head, re.I)
        if appendix_match:
            current_bucket = ("appendix", appendix_match.group(1).upper())
        elif re.search(r"ACKNOWLEDGMENTS|INDEX|GLOSSARY", head, re.I):
            current_bucket = ("misc", None)
        # Pressbooks section openers are all-caps headings, sometimes with the
        # section number on a following line. Do not match the mixed-case TOC.
        for line_index, line in enumerate(lines[:12]):
            section_code = re.search(r"\(([1-9]\.\d+)\)\s*$", line)
            heading = line[:section_code.start()].strip() if section_code else ""
            if section_code and not heading and line_index:
                heading = lines[line_index - 1].strip()
            letters = re.sub(r"[^A-Za-z]", "", heading)
            if section_code and letters and letters.isupper() and section_code.group(1) in section_nodes:
                current_bucket = ("section", section_code.group(1))
                break
        if re.search(r"KEY TERMS, KEY EQUATIONS, SUMMARIES, AND EXERCISES", head, re.I):
            chapter_for_resource = int(re.search(r"CHAPTER\s+([1-9])", head, re.I).group(1)) if re.search(r"CHAPTER\s+([1-9])", head, re.I) else (current_bucket[1] if isinstance(current_bucket[1], int) else 1)
            current_bucket = ("intro", chapter_for_resource)

        paragraphs = page_paragraphs(lines)
        bucket_type, bucket_key = current_bucket
        if bucket_type == "section" and bucket_key:
            target = section_nodes[bucket_key]["blocks"]
            node_id = section_nodes[bucket_key]["node"]["id"]
        elif bucket_type == "intro" and isinstance(bucket_key, int):
            target = chapter_nodes[bucket_key]["intro"]["blocks"]
            node_id = chapter_nodes[bucket_key]["intro"]["node"]["id"]
        elif bucket_type == "appendix" and bucket_key in appendix_by_letter:
            target = appendix_by_letter[bucket_key]["blocks"]
            node_id = appendix_by_letter[bucket_key]["node"]["id"]
        elif bucket_type == "misc":
            target, node_id = misc_blocks, BACK_MATTER_ID
        else:
            target, node_id = front_blocks, FRONT_MATTER_ID
        for paragraph in paragraphs:
            if re.match(r"^(?:Table of Contents|CONTENTS|PREFACE\s*\|?)$", paragraph, re.I):
                continue
            block = classify_block(paragraph, page_number, node_id, len(target))
            if has_restricted_license_marker(searchable_block_text(block)):
                block = withheld_block(block)
                restricted_content_count += 1
            if block["type"] == "list" and target and target[-1]["type"] in {"list", "learning-objectives"}:
                target[-1].setdefault("items", []).extend(block.get("items", []))
                continue
            if block["type"] == "heading" and target and target[-1]["type"] == "heading" and target[-1].get("text", "").casefold() == block.get("text", "").casefold():
                continue
            if paragraph.lower().startswith("figure "):
                figure_captions += 1
            caption = block.get("caption", "")
            asset_credit = f"{caption} {block.get('attribution', '')}"
            explicitly_cc_by = re.search(r"\bCC\s*BY\b", asset_credit, re.I) and not re.search(r"\bCC\s*BY\s*-?\s*NC\b", asset_credit, re.I)
            if block.get("type") == "figure" and explicitly_cc_by:
                try:
                    page_images = reader.pages[page_number - 1].images
                    if len(page_images) == 1:
                        image = page_images[0]
                        extension = image.image.format.lower()
                        asset_id = f"{ID_PREFIX}-figure-{stable_id(f'{page_number}:{caption}')[:12]}"
                        relative_path = f"editions/{edition_id}/assets/{asset_id}.{extension}"
                        image_data = image.data
                        image_hash = hashlib.sha256(image_data).hexdigest()
                        media_type = "image/jpeg" if extension in {"jpg", "jpeg"} else f"image/{extension}"
                        block["assetId"] = asset_id
                        block["note"] = "Image hosted by Lycium under the figure's explicit CC BY attribution in the source edition."
                        attribution = f"{caption} {block.get('attribution', '')} Source edition: {PUBLICATION_METADATA['title']}, {PUBLICATION_METADATA['publisher']}, {EDITION_METADATA['publishedAt']}, PDF p. {page_number}."
                        assets.append({"id": asset_id, "contentNodeId": node_id, "path": relative_path, "mediaType": media_type, "sha256": image_hash, "alt": caption, "caption": caption, "attribution": attribution, "license": {"identifier": "CC-BY-4.0", "name": "Creative Commons Attribution 4.0 International", "url": "https://creativecommons.org/licenses/by/4.0/", "attribution": attribution}})
                        asset_bytes[relative_path] = image_data
                except Exception as exc:
                    print(f"Skipping explicitly marked image on PDF page {page_number}: {exc}", file=sys.stderr)
            target.append(block)

    edition_root = output / "editions" / edition_id
    original_document_path = EDITION_METADATA.get("originalDocumentPath")
    if original_document_path:
        if EDITION_METADATA.get("originalDocumentRedistributionApproved") is not True:
            raise ValueError("Original PDF storage requires explicit redistribution approval in the reviewed source profile.")
        original_document_path = original_document_path.replace("{editionId}", edition_id)
        copy_source_document(pdf_path, output, original_document_path)
    section_dir = edition_root / "sections"
    section_dir.mkdir(parents=True, exist_ok=True)
    assets_dir = edition_root / "assets"
    expected_asset_paths = {output / relative_path for relative_path in asset_bytes}
    if assets_dir.exists():
        for stale_asset in assets_dir.iterdir():
            if stale_asset.is_file() and stale_asset not in expected_asset_paths:
                stale_asset.unlink()
    for relative_path, payload in asset_bytes.items():
        asset_path = output / relative_path
        asset_path.parent.mkdir(parents=True, exist_ok=True)
        asset_path.write_bytes(payload)
    for number, _, _ in CHAPTERS:
        intro = chapter_nodes[number]["intro"]
        if not intro["blocks"]:
            chapter_nodes[number]["node"]["children"] = [node for node in chapter_nodes[number]["node"]["children"] if node["id"] != intro["node"]["id"]]
    shard_map = {FRONT_MATTER_ID: front_blocks, BACK_MATTER_ID: misc_blocks}
    shard_map.update({data["node"]["id"]: data["blocks"] for data in section_nodes.values()})
    shard_map.update({data["node"]["id"]: data["blocks"] for data in (chapter_nodes[n]["intro"] for n, _, _ in CHAPTERS)})
    shard_map.update({data["node"]["id"]: data["blocks"] for data in appendix_by_letter.values()})
    duplicate_headings = 0
    attached_subquestions = 0
    for node_id, blocks in list(shard_map.items()):
        blocks, removed = remove_adjacent_duplicate_headings(blocks)
        blocks, attached = group_exercise_parts(blocks)
        shard_map[node_id] = blocks
        duplicate_headings += removed
        attached_subquestions += attached
    if duplicate_headings:
        warnings.append(f"Removed {duplicate_headings} exact adjacent duplicate headings from extracted content.")
    if attached_subquestions:
        warnings.append(f"Structured {attached_subquestions} lettered or roman subquestions under numbered exercises where the source extraction preserved their labels.")
    passages = []
    content_nodes = [front, *(chapter_nodes[n]["intro"]["node"] for n, _, _ in CHAPTERS if chapter_nodes[n]["intro"]["blocks"]), *(data["node"] for data in section_nodes.values()), *(data["node"] for data in appendix_by_letter.values()), misc_node]
    expected_section_files = {f"{node['id']}.json" for node in content_nodes}
    for stale_section in section_dir.glob("*.json"):
        if stale_section.name not in expected_section_files:
            stale_section.unlink()
    for node in content_nodes:
        blocks = shard_map[node["id"]]
        path = section_dir / f"{node['id']}.json"
        payload = {"contentNodeId": node["id"], "editionId": edition_id, "sourceArtifactSha256": artifact_hash, "blocks": blocks}
        write_json(path, payload, indent=None)
        for block in blocks:
            passage = passage_from_block(edition_id=edition_id, node_id=node["id"], block=block, source_url=BOOK_URL, attribution=ATTRIBUTION, license_data=LICENSE, source_page=block.get("sourcePage"))
            if passage:
                passages.append(passage)
    nested_content = [front, *(chapter_nodes[number]["node"] for number, _, _ in CHAPTERS), {"id": APPENDICES_ID, "stableAnchor": APPENDICES_ID, "title": "Appendices", "kind": "part", "sourceUrl": BOOK_URL, "license": LICENSE, "children": appendix_nodes}, misc_node]
    nodes = []
    def flatten(items):
        for item in items:
            nodes.append(item)
            flatten(item.get("children", []))
    flatten(nested_content)
    warnings.extend(["Figure images without a verified permissive asset-level license were omitted; some source figures are CC BY-NC-SA.", "Tables preserve extracted source text; cell boundaries, complex page layout, and some mathematical typography may need editorial review."])
    if restricted_content_count:
        warnings.append(f"Withheld {restricted_content_count} content blocks carrying explicit CC BY-NC-SA markers because separate Lycium redistribution permission is not recorded.")
    if empty_pages:
        warnings.append(f"No extractable text found on {len(empty_pages)} pages: {', '.join(map(str, empty_pages[:30]))}{'…' if len(empty_pages) > 30 else ''}.")
    edition = {"id": edition_id, "publicationId": PUBLICATION_ID, **{**EDITION_METADATA, **({"originalDocumentPath": original_document_path} if original_document_path else {})}, "sourceUrl": BOOK_URL, "sourceArtifactSha256": artifact_hash, "sourceArtifactName": pdf_path.name, "content": nested_content, "assets": assets, "searchIndexPath": f"editions/{edition_id}/search-index.json", "importReport": {"status": "partial", "nodeCount": len(nodes), "passageCount": len(passages), "assetCount": len(assets), "sourcePageCount": len(reader.pages), "textPageCount": scanned_pages, "excludedContentsPageCount": contents_pages, "figureCaptionCount": figure_captions, "withheldContentBlockCount": restricted_content_count, "warnings": warnings}}
    publication = {"id": PUBLICATION_ID, **PUBLICATION_METADATA, "sourceUrl": BOOK_URL, "license": LICENSE, "editionIds": [edition_id]}
    write_json(edition_root / "edition.json", edition)
    write_json(edition_root / "search-index.json", {"editionId": edition_id, "passages": passages}, indent=None)
    merge_manifest(output, publication, edition)
    redact_existing_restricted_passages(output, PUBLICATION_ID)
    return edition["importReport"]


def redact_existing_restricted_passages(output: Path, publication_id: str) -> int:
    """Tombstone older marked source material without changing citation IDs."""
    manifest_path = output / "manifest.json"
    if not manifest_path.exists():
        return 0
    manifest = json.loads(manifest_path.read_text("utf-8"))
    redacted = 0
    for record in manifest.get("editions", []):
        if record.get("publicationId") != publication_id:
            continue
        edition_path = output / "editions" / record["id"] / "edition.json"
        if not edition_path.exists():
            continue
        edition = json.loads(edition_path.read_text("utf-8"))
        edition_changed = False
        for node in flatten_content_nodes(edition.get("content", [])):
            content_path = node.get("contentPath")
            if not content_path:
                continue
            shard_path = output / content_path
            if not shard_path.exists():
                continue
            shard = json.loads(shard_path.read_text("utf-8"))
            changed = False
            for index, block in enumerate(shard.get("blocks", [])):
                if not block.get("withheld") and has_restricted_license_marker(searchable_block_text(block)):
                    shard["blocks"][index] = withheld_block(block)
                    changed = edition_changed = True
                    redacted += 1
            if changed:
                write_json(shard_path, shard, indent=None)
        index_path = output / edition.get("searchIndexPath", "")
        if index_path.exists():
            search_index = json.loads(index_path.read_text("utf-8"))
            for passage in search_index.get("passages", []):
                if passage.get("status") != "withheld" and has_restricted_license_marker(passage.get("text", "")):
                    passage["text"] = "Source content withheld pending license review."
                    passage["status"] = "withheld"
                    edition_changed = True
                    redacted += 1
            write_json(index_path, search_index, indent=None)
        if edition_changed:
            report = edition.setdefault("importReport", {})
            report["warnings"] = list(dict.fromkeys([*report.get("warnings", []), "Some source blocks or passages carrying explicit CC BY-NC-SA markers were withheld pending verified Lycium redistribution permission; stable citation identifiers were retained."]))
            write_json(edition_path, edition)
            for entry in manifest.get("editions", []):
                if entry.get("id") == edition["id"]:
                    entry["importReport"] = report
    write_json(manifest_path, manifest)
    return redacted


def flatten_content_nodes(nodes: list[dict]) -> list[dict]:
    return [node for item in nodes for node in [item, *flatten_content_nodes(item.get("children", []))]]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="Locally acquired LOUIS General Chemistry PDF")
    parser.add_argument("--output", type=Path, default=Path("apps/lycium-web/public/library-data"))
    args = parser.parse_args()
    try:
        report = import_pdf(args.pdf, args.output)
    except Exception as exc:
        print(f"Library PDF import failed: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
