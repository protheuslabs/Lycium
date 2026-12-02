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

BOOK_URL = "https://louis.pressbooks.pub/chemistry1/"
PUBLICATION_ID = "louis-general-chemistry-science-majors"
EDITION_ID = "louis-general-chemistry-2022"
ATTRIBUTION = "General Chemistry. Copyright © 2022 by LOUIS: The Louisiana Library Network. Licensed under CC BY 4.0, except where otherwise noted."
LICENSE = {"identifier": "CC-BY-4.0", "name": "Creative Commons Attribution 4.0 International", "url": "https://creativecommons.org/licenses/by/4.0/", "attribution": ATTRIBUTION}

CHAPTERS = [
    (1, "Essential Ideas", [("1.1", "Chemistry in Context"), ("1.2", "Phases and Classification of Matter"), ("1.3", "Physical and Chemical Properties"), ("1.4", "Measurements"), ("1.5", "Measurement Uncertainty, Accuracy, and Precision"), ("1.6", "Mathematical Treatment of Measurement Results")]),
    (2, "Atoms, Molecules, and Ions", [("2.1", "Early Ideas in Atomic Theory"), ("2.2", "Evolution of Atomic Theory"), ("2.3", "Atomic Structure and Symbolism"), ("2.4", "Chemical Formulas")]),
    (3, "Electronic Structure and Periodic Properties of Elements", [("3.1", "Electromagnetic Energy"), ("3.2", "The Bohr Model"), ("3.3", "Development of Quantum Theory"), ("3.4", "Electronic Structure of Atoms (Electron Configurations)"), ("3.5", "Periodic Variations in Element Properties"), ("3.6", "The Periodic Table"), ("3.7", "Molecular and Ionic Compounds")]),
    (4, "Chemical Bonding and Molecular Geometry", [("4.1", "Ionic Bonding"), ("4.2", "Covalent Bonding"), ("4.3", "Chemical Nomenclature"), ("4.4", "Lewis Symbols and Structures"), ("4.5", "Formal Charges and Resonance"), ("4.6", "Molecular Structure and Polarity")]),
    (5, "Advanced Theories of Bonding", [("5.1", "Valence Bond Theory"), ("5.2", "Hybrid Atomic Orbitals"), ("5.3", "Multiple Bonds"), ("5.4", "Molecular Orbital Theory")]),
    (6, "Composition of Substances and Solutions", [("6.1", "Formula Mass"), ("6.2", "Determining Empirical and Molecular Formulas"), ("6.3", "Molarity"), ("6.4", "Other Units for Solution Concentrations")]),
    (7, "Stoichiometry of Chemical Reactions", [("7.1", "Writing and Balancing Chemical Equations"), ("7.2", "Classifying Chemical Reactions"), ("7.3", "Reaction Stoichiometry"), ("7.4", "Reaction Yields"), ("7.5", "Quantitative Chemical Analysis")]),
    (8, "Gases", [("8.1", "Gas Pressure"), ("8.2", "Relating Pressure, Volume, Amount, and Temperature: The Ideal Gas Law"), ("8.3", "Stoichiometry of Gaseous Substances, Mixtures, and Reactions"), ("8.4", "Effusion and Diffusion"), ("8.5", "The Kinetic-Molecular Theory"), ("8.6", "Non-Ideal Gas Behavior")]),
    (9, "Thermochemistry", [("9.1", "Energy Basics"), ("9.2", "Calorimetry"), ("9.3", "Enthalpy"), ("9.4", "Strengths of Ionic and Covalent Bonds")]),
]
CHAPTER_TITLES = {number: title for number, title, _ in CHAPTERS}
SECTION_TITLES = {code: title for _, _, sections in CHAPTERS for code, title in sections}
APPENDICES = ["The Periodic Table", "Essential Mathematics", "Units and Conversion Factors", "Fundamental Physical Constants", "Water Properties", "Composition of Commercial Acids and Bases", "Standard Thermodynamic Properties for Selected Substances", "Ionization Constants of Weak Acids", "Ionization Constants of Weak Bases", "Solubility Products", "Formation Constants for Complex Ions", "Standard Electrode (Half-Cell) Potentials", "Half-Lives for Several Radioactive Isotopes"]


def stable_id(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:20]


def normalized_lines(text: str) -> list[str]:
    text = unicodedata.normalize("NFC", text).replace("\x00", "")
    lines = []
    for raw in text.splitlines():
        line = re.sub(r"\s+", " ", raw).strip()
        # The source PDF's embedded text map splits many words after a
        # consonant (for example, "c omposition" and "w ays"). Join this
        # unambiguous single-letter pattern while preserving English articles.
        line = re.sub(r"\b([bcdfghjklmnpqrstvwxyz]) ([a-z]{2,})\b", r"\1\2", line)
        if not line:
            if lines and lines[-1] != "":
                lines.append("")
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
    while lines and lines[-1] == "":
        lines.pop()
    return lines


def classify_block(text: str, page_number: int, node_id: str, index: int) -> dict:
    clean = " ".join(text.split())
    lower = clean.lower()
    block_id = f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}') }"
    figure = re.match(r"^figure\s+(\d+(?:\.\d+)?)\s*(.*)$", clean, re.I)
    if figure:
        return {"id": block_id, "type": "figure", "caption": clean, "sourcePage": page_number, "note": "Figure caption retained. Its source image is omitted because asset-level reuse rights have not been individually verified."}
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
    if re.match(r"^\d+\.\s+", clean):
        return {"id": block_id, "type": "exercise", "text": clean, "sourcePage": page_number}
    bullet = re.match(r"^[•▪◦-]\s*(.+)$", clean)
    if bullet:
        return {"id": block_id, "type": "list", "text": clean, "items": [bullet.group(1)], "sourcePage": page_number}
    alpha = re.sub(r"[^A-Za-z]", "", clean)
    if len(clean) < 120 and len(alpha) >= 5 and alpha.isupper():
        return {"id": block_id, "type": "heading", "text": clean, "level": 3, "sourcePage": page_number}
    if clean.lower() in {"solution", "check your learning", "answer", "answers", "learning objectives", "chapter outline", "key terms", "key equations", "summary", "exercises"}:
        return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "heading", "text": clean, "level": 3, "sourcePage": page_number}
    if len(clean) < 180 and (" = " in clean or re.search(r"(?:→|⇌|\b(?:mol|g|kg|m/s|kJ|kPa)\b).{0,45}=", clean)):
        return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "equation", "text": clean, "sourcePage": page_number}
    return {"id": f"block-{stable_id(f'{node_id}:{page_number}:{index}:{clean}')}", "type": "paragraph", "text": clean, "sourcePage": page_number}


def page_paragraphs(lines: list[str]) -> list[str]:
    paragraphs: list[str] = []
    current: list[str] = []
    in_table = False
    for line in lines:
        if not line:
            if current:
                paragraphs.append("\n".join(current) if in_table else " ".join(current))
                current = []
            in_table = False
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
        is_label = bool(is_figure_or_table or re.match(r"^(?:[•▪◦-]|\d+\.)\s", line) or (len(line) < 120 and (re.match(r"^(?:Example|Solution|Answer|Answers|Check Your Learning|Learning Objectives|Chapter Outline|By the end of this)\b", line, re.I) or (len(re.sub(r"[^A-Za-z]", "", line)) >= 5 and re.sub(r"[^A-Za-z]", "", line).isupper()))))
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
    reader = PdfReader(str(pdf_path), strict=False)
    if reader.is_encrypted:
        raise ValueError("Encrypted source PDFs are not supported.")

    chapter_nodes: dict[int, dict] = {}
    section_nodes: dict[str, dict] = {}
    for number, title, sections in CHAPTERS:
        chapter_id = f"louis-chapter-{number}"
        children = []
        for code, section_title in sections:
            node_id = f"louis-section-{code.replace('.', '-') }"
            node = {"id": node_id, "stableAnchor": node_id, "title": f"{code} {section_title}", "kind": "section", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{EDITION_ID}/sections/{node_id}.json", "children": []}
            section_nodes[code] = {"node": node, "blocks": []}
            children.append(node)
        intro_id = f"louis-chapter-{number}-intro"
        intro = {"id": intro_id, "stableAnchor": intro_id, "title": f"Chapter {number} introduction and chapter resources", "kind": "subsection", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{EDITION_ID}/sections/{intro_id}.json", "children": []}
        chapter = {"id": chapter_id, "stableAnchor": chapter_id, "title": f"Chapter {number}: {title}", "kind": "chapter", "sourceUrl": BOOK_URL, "license": LICENSE, "children": [intro, *children]}
        chapter_nodes[number] = {"node": chapter, "intro": {"node": intro, "blocks": []}}

    front = {"id": "louis-front-matter", "stableAnchor": "louis-front-matter", "title": "Front matter", "kind": "front-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{EDITION_ID}/sections/louis-front-matter.json", "children": []}
    front_blocks = []
    appendix_nodes = []
    appendix_by_letter = {}
    for letter, title in zip("ABCDEFGHIJKLM", APPENDICES):
        node_id = f"louis-appendix-{letter.lower()}"
        node = {"id": node_id, "stableAnchor": node_id, "title": f"Appendix {letter}: {title}", "kind": "back-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{EDITION_ID}/sections/{node_id}.json", "children": []}
        appendix_nodes.append(node)
        appendix_by_letter[letter] = {"node": node, "blocks": []}
    misc_node = {"id": "louis-back-matter", "stableAnchor": "louis-back-matter", "title": "Acknowledgments and back matter", "kind": "back-matter", "sourceUrl": BOOK_URL, "license": LICENSE, "contentPath": f"editions/{EDITION_ID}/sections/louis-back-matter.json", "children": []}
    misc_blocks = []

    current_bucket = ("front", None)
    scanned_pages = 0
    empty_pages = []
    figure_captions = 0
    assets = []
    asset_bytes = {}
    for page_index, page in enumerate(reader.pages):
        page_number = page_index + 1
        try:
            raw = page.extract_text() or ""
        except Exception as exc:  # A corrupt page must not silently erase the rest of the book.
            empty_pages.append(page_number)
            continue
        lines = normalized_lines(raw)
        if not lines:
            empty_pages.append(page_number)
            continue
        scanned_pages += 1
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
            target, node_id = misc_blocks, "louis-back-matter"
        else:
            target, node_id = front_blocks, "louis-front-matter"
        for paragraph in paragraphs:
            if re.match(r"^(?:Table of Contents|CONTENTS|PREFACE\s*\|?)$", paragraph, re.I):
                continue
            block = classify_block(paragraph, page_number, node_id, len(target))
            if paragraph.lower().startswith("figure "):
                figure_captions += 1
            caption = block.get("caption", "")
            explicitly_cc_by = re.search(r"\bCC\s*BY\b", caption, re.I) and not re.search(r"\bCC\s*BY\s*-?\s*NC\b", caption, re.I)
            if block.get("type") == "figure" and explicitly_cc_by:
                try:
                    page_images = reader.pages[page_number - 1].images
                    if len(page_images) == 1:
                        image = page_images[0]
                        extension = image.image.format.lower()
                        asset_id = f"louis-figure-{stable_id(f'{page_number}:{caption}')[:12]}"
                        relative_path = f"editions/{EDITION_ID}/assets/{asset_id}.{extension}"
                        image_data = image.data
                        image_hash = hashlib.sha256(image_data).hexdigest()
                        media_type = "image/jpeg" if extension in {"jpg", "jpeg"} else f"image/{extension}"
                        block["assetId"] = asset_id
                        block["note"] = "Image hosted by Lycium under the figure's explicit CC BY attribution in the source edition."
                        attribution = f"{caption} Source edition: General Chemistry, LOUIS, 2022, PDF p. {page_number}."
                        assets.append({"id": asset_id, "contentNodeId": node_id, "path": relative_path, "mediaType": media_type, "sha256": image_hash, "alt": caption, "caption": caption, "attribution": attribution, "license": {"identifier": "CC-BY-4.0", "name": "Creative Commons Attribution 4.0 International", "url": "https://creativecommons.org/licenses/by/4.0/", "attribution": attribution}})
                        asset_bytes[relative_path] = image_data
                except Exception as exc:
                    print(f"Skipping explicitly marked image on PDF page {page_number}: {exc}", file=sys.stderr)
            target.append(block)

    edition_root = output / "editions" / EDITION_ID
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
    shard_map = {"louis-front-matter": front_blocks, "louis-back-matter": misc_blocks}
    shard_map.update({data["node"]["id"]: data["blocks"] for data in section_nodes.values()})
    shard_map.update({data["node"]["id"]: data["blocks"] for data in (chapter_nodes[n]["intro"] for n, _, _ in CHAPTERS)})
    shard_map.update({data["node"]["id"]: data["blocks"] for data in appendix_by_letter.values()})
    passages = []
    content_nodes = [front, *(chapter_nodes[n]["intro"]["node"] for n, _, _ in CHAPTERS if chapter_nodes[n]["intro"]["blocks"]), *(data["node"] for data in section_nodes.values()), *(data["node"] for data in appendix_by_letter.values()), misc_node]
    expected_section_files = {f"{node['id']}.json" for node in content_nodes}
    for stale_section in section_dir.glob("*.json"):
        if stale_section.name not in expected_section_files:
            stale_section.unlink()
    for node in content_nodes:
        blocks = shard_map[node["id"]]
        path = section_dir / f"{node['id']}.json"
        payload = {"contentNodeId": node["id"], "editionId": EDITION_ID, "sourceArtifactSha256": artifact_hash, "blocks": blocks}
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        for block in blocks:
            text = block.get("text") or block.get("caption", "")
            if block.get("sourceText"):
                text = f"{text}\n{block['sourceText']}"
            if len(text) < 20:
                continue
            passage_key = ":".join((EDITION_ID, node["id"], block["id"]))
            passage_id = f"passage-{stable_id(passage_key)}"
            source_page = block.get("sourcePage")
            passage = {"id": passage_id, "contentNodeId": node["id"], "stableAnchor": block["id"], "text": text, "sourcePage": source_page, "sourceUrl": BOOK_URL, "attribution": ATTRIBUTION, "license": LICENSE}
            passages.append(passage)
    nested_content = [front, *(chapter_nodes[number]["node"] for number, _, _ in CHAPTERS), {"id": "louis-appendices", "stableAnchor": "louis-appendices", "title": "Appendices", "kind": "part", "sourceUrl": BOOK_URL, "license": LICENSE, "children": appendix_nodes}, misc_node]
    nodes = []
    def flatten(items):
        for item in items:
            nodes.append(item)
            flatten(item.get("children", []))
    flatten(nested_content)
    warnings = ["Figure images without a verified permissive asset-level license were omitted; some source figures are CC BY-NC-SA.", "Tables preserve extracted source text; cell boundaries, complex page layout, and some mathematical typography may need editorial review."]
    if empty_pages:
        warnings.append(f"No extractable text found on {len(empty_pages)} pages: {', '.join(map(str, empty_pages[:30]))}{'…' if len(empty_pages) > 30 else ''}.")
    edition = {"id": EDITION_ID, "publicationId": PUBLICATION_ID, "version": "LOUIS 2022 PDF normalized text", "publishedAt": "2022", "importedAt": "reproducible-local-import", "sourceUrl": BOOK_URL, "sourceArtifactSha256": artifact_hash, "sourceArtifactName": pdf_path.name, "language": "en", "academicLevel": "College and dual enrollment", "content": nested_content, "assets": assets, "searchIndexPath": f"editions/{EDITION_ID}/search-index.json", "importReport": {"status": "partial", "nodeCount": len(nodes), "passageCount": len(passages), "assetCount": len(assets), "sourcePageCount": len(reader.pages), "textPageCount": scanned_pages, "figureCaptionCount": figure_captions, "warnings": warnings}}
    publication = {"id": PUBLICATION_ID, "title": "General Chemistry", "subtitle": "For Science Majors", "authors": ["Allison Soult", "Andrew Eklund", "Carol Martinez", "Don Frantz", "Donald Carpenetti", "Edward J. Neth", "Emad El-Giar", "George Kaminski", "Jason Powell", "Jennifer Look", "Klaus Theopold", "Mark Blaser", "Paul Flowers", "Paul Hooker", "Richard Langley", "Simon Bott", "Thomas Sorensen", "Troy Milliken", "Vicki Moravec", "William R. Robinson"], "editors": ["Conrad Jones", "David Dunaway", "John B. Hopkins", "Soma Mukherjee", "Yu Wang"], "publisher": "LOUIS: The Louisiana Library Network", "publishedAt": "2022", "subjects": ["Chemistry"], "tags": ["general chemistry", "atoms", "molecules", "stoichiometry", "open textbook"], "language": "en", "academicLevel": "College and dual enrollment", "sourceUrl": BOOK_URL, "license": {**LICENSE, "exceptions": [{"scope": "Figure, table, and other embedded assets", "license": "Varies by asset; some are CC BY-NC-SA 4.0", "note": "Embedded visual assets are omitted unless an individual reuse license is verified."}]}, "editionIds": [EDITION_ID]}
    (edition_root / "edition.json").write_text(json.dumps(edition, ensure_ascii=False, indent=2) + "\n", "utf-8")
    (edition_root / "search-index.json").write_text(json.dumps({"editionId": EDITION_ID, "passages": passages}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    manifest = {"contractVersion": "library-v1", "publications": [publication], "editions": [edition]}
    output.mkdir(parents=True, exist_ok=True)
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return edition["importReport"]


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
