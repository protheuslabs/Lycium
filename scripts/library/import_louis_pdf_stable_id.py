from __future__ import annotations
import hashlib
import json
import re
import unicodedata
from pathlib import Path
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
