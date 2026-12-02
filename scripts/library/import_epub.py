#!/usr/bin/env python3
"""Import a licensed EPUB into Lycium's static Library format.

The importer is deterministic and does not execute EPUB content. Figure assets
are copied only when their license and attribution are explicitly supplied in
an asset-license map. It emits a warning for omitted or unsupported content.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import mimetypes
import posixpath
import re
import sys
import zipfile
from copy import deepcopy
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

from library_ingest import merge_manifest, normalize_text, passage_from_block, stable_id, versioned_edition_id, write_json

MAX_ARCHIVE_BYTES = 256 * 1024 * 1024
MAX_EXPANDED_BYTES = 512 * 1024 * 1024
MAX_ENTRY_BYTES = 64 * 1024 * 1024
MAX_ENTRIES = 12_000
BLOCK_TAGS = {"p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "math"}
INLINE_TAGS = {"a", "abbr", "b", "br", "code", "em", "i", "math", "mfrac", "mi", "mn", "mo", "mrow", "msup", "msub", "msubsup", "q", "s", "small", "span", "strong", "sub", "sup", "u", "var"}
DROP_TAGS = {"script", "style", "iframe", "object", "embed", "form", "input", "video", "audio"}


def local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def safe_member(name: str) -> str:
    normalized = unquote(name).replace("\\", "/")
    if normalized.startswith("/") or re.match(r"^[A-Za-z]:", normalized):
        raise ValueError(f"Unsafe archive path: {name}")
    normalized = posixpath.normpath(normalized)
    if normalized in {"", ".", ".."} or normalized.startswith("../"):
        raise ValueError(f"Unsafe archive path: {name}")
    return normalized


def resolve_member(base_file: str, href: str) -> tuple[str, str]:
    path, _, fragment = unquote(href).partition("#")
    if not path:
        return base_file, fragment
    return safe_member(posixpath.join(posixpath.dirname(base_file), path)), fragment


def safe_inline(element: ET.Element) -> str:
    tag = local_name(element.tag)
    content = html.escape(element.text or "")
    for child in list(element):
        if local_name(child.tag) not in DROP_TAGS:
            content += safe_inline(child)
        content += html.escape(child.tail or "")
    if tag not in INLINE_TAGS:
        return content
    if tag == "br":
        return "<br/>"
    if tag == "a":
        href = element.attrib.get("href", "").strip()
        scheme = urlsplit(href).scheme.lower()
        if href and scheme in {"", "http", "https", "mailto"} and not href.startswith("//"):
            return f'<a href="{html.escape(href, quote=True)}">{content}</a>'
    return f"<{tag}>{content}</{tag}>"


def read_package(archive: zipfile.ZipFile):
    files = {}
    for info in archive.infolist():
        if info.is_dir():
            continue
        member = safe_member(info.filename)
        files[member] = info
    if len(files) > MAX_ENTRIES:
        raise ValueError(f"EPUB contains too many files (limit {MAX_ENTRIES}).")
    if sum(info.file_size for info in files.values()) > MAX_EXPANDED_BYTES:
        raise ValueError("EPUB exceeds expanded-size safety limit.")
    if any(info.file_size > MAX_ENTRY_BYTES for info in files.values()):
        raise ValueError("EPUB contains an entry exceeding the per-file safety limit.")
    if "META-INF/container.xml" not in files:
        raise ValueError("EPUB is missing META-INF/container.xml.")
    container = ET.fromstring(archive.read("META-INF/container.xml"))
    rootfile = next((node.attrib.get("full-path") for node in container.iter() if local_name(node.tag) == "rootfile"), None)
    if not rootfile:
        raise ValueError("EPUB container does not identify its OPF package file.")
    opf_path = safe_member(rootfile)
    package = ET.fromstring(archive.read(opf_path))
    manifest = {}
    for item in package.iter():
        if local_name(item.tag) != "item" or not item.attrib.get("id") or not item.attrib.get("href"):
            continue
        path, _ = resolve_member(opf_path, item.attrib["href"])
        manifest[item.attrib["id"]] = {**item.attrib, "path": path}
    return opf_path, package, manifest, files


def block_from(element: ET.Element, node_id: str, index: int) -> tuple[dict, str | None]:
    tag = local_name(element.tag)
    text = normalize_text("".join(element.itertext()))
    level = int(tag[1]) if len(tag) == 2 and tag.startswith("h") and tag[1].isdigit() else None
    kind = "heading" if level else "equation" if tag == "math" else "paragraph"
    block = {"id": stable_id("block", f"{node_id}:{index}:{kind}"), "type": kind, "text": text, "html": safe_inline(element)}
    if element.attrib.get("id"):
        block["sourceAnchor"] = element.attrib["id"]
    if level:
        block["level"] = level
    return block, text or None


def structured_list_items(element: ET.Element) -> list[dict]:
    def direct_text(item: ET.Element) -> str:
        parts = [item.text or ""]
        for child in item:
            if local_name(child.tag) not in {"ol", "ul"}:
                parts.append("".join(child.itertext()))
            parts.append(child.tail or "")
        return normalize_text("".join(parts))

    result = []
    for item in element:
        if local_name(item.tag) != "li":
            continue
        entry = {"text": direct_text(item)}
        nested_list = next((child for child in item if local_name(child.tag) in {"ol", "ul"}), None)
        children = structured_list_items(nested_list) if nested_list is not None else []
        if children:
            entry["children"] = children
            entry["childrenOrdered"] = local_name(nested_list.tag) == "ol"
        result.append(entry)
    return result


def extract_document(archive: zipfile.ZipFile, path: str, node_id: str, asset_map: dict, warnings: list[str], assets: list[dict], asset_bytes: dict):
    root = ET.fromstring(archive.read(path))
    body = next((node for node in root.iter() if local_name(node.tag) == "body"), root)
    blocks: list[dict] = []
    texts: list[str] = []

    def visit(parent: ET.Element):
        for child in list(parent):
            tag = local_name(child.tag)
            if tag in DROP_TAGS:
                warnings.append(f"Removed unsupported or executable <{tag}> from {path}.")
                continue
            if tag in BLOCK_TAGS:
                block, text = block_from(child, node_id, len(blocks))
                blocks.append(block)
                if text:
                    texts.append(text)
                continue
            if tag in {"ul", "ol"}:
                items = structured_list_items(child)
                blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:list"), "type": "list", "structuredItems": items, "ordered": tag == "ol"})
                def flatten_items(values):
                    return [text for item in values for text in [item["text"], *flatten_items(item.get("children", []))] if text]
                texts.extend(flatten_items(items))
                continue
            if tag == "table":
                rows = []
                for tr in child.iter():
                    if local_name(tr.tag) == "tr":
                        cells = [normalize_text("".join(cell.itertext())) for cell in tr if local_name(cell.tag) in {"td", "th"}]
                        if cells:
                            rows.append(cells)
                if rows:
                    has_header = any(local_name(cell.tag) == "th" for row in child.iter() if local_name(row.tag) == "tr" for cell in row)
                    blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:table"), "type": "table", "headers": rows[0] if has_header else [], "rows": rows[1:] if has_header else rows})
                    texts.extend(" | ".join(row) for row in rows)
                continue
            if tag == "figure":
                caption = normalize_text(" ".join("".join(item.itertext()) for item in child.iter() if local_name(item.tag) == "figcaption"))
                figure_block_added = False
                for image in (item for item in child.iter() if local_name(item.tag) == "img"):
                    image_path, _ = resolve_member(path, image.attrib.get("src", ""))
                    details = asset_map.get(image_path)
                    if not isinstance(details, dict) or not details.get("license") or not details.get("attribution"):
                        warnings.append(f"Omitted figure {image_path}: asset-specific license and attribution were not verified.")
                        continue
                    license_id = str(details["license"]).upper()
                    if any(marker in license_id for marker in ("-NC", "-ND")):
                        warnings.append(f"Omitted figure {image_path}: {license_id} requires separate redistribution review.")
                        continue
                    try:
                        data = archive.read(image_path)
                    except KeyError:
                        warnings.append(f"Omitted missing figure asset {image_path}.")
                        continue
                    digest = hashlib.sha256(data).hexdigest()
                    suffix = PurePosixPath(image_path).suffix.lower() or ".bin"
                    asset_id = stable_id("asset", f"{node_id}:{digest}", length=32)
                    output_path = f"/library/assets/{digest}{suffix}"
                    attribution = str(details["attribution"])
                    assets.append({"id": asset_id, "contentNodeId": node_id, "path": output_path, "mediaType": mimetypes.guess_type(image_path)[0] or "application/octet-stream", "sha256": digest, "alt": image.attrib.get("alt", ""), "caption": caption, "attribution": attribution, "license": {"identifier": license_id, "name": license_id, "url": details.get("licenseUrl"), "attribution": attribution}})
                    asset_bytes[output_path] = data
                    blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:{asset_id}"), "type": "figure", "assetId": asset_id, "caption": caption, "alt": image.attrib.get("alt", ""), "attribution": attribution})
                    figure_block_added = True
                if not figure_block_added and caption:
                    blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:figure-caption"), "type": "figure", "caption": caption, "note": "Caption retained from the EPUB. Its image was omitted because asset-level reuse rights were not verified."})
                    texts.append(caption)
                continue
            if tag == "img":
                warnings.append(f"Omitted image {child.attrib.get('src', '')} outside a supported figure block in {path}.")
                continue
            visit(child)

    visit(body)
    return blocks, texts


def walk_nodes(nodes: list[dict]):
    for node in nodes:
        yield node
        yield from walk_nodes(node.get("children", []))


def import_epub(epub_path: Path, output_dir: Path, source_config_path: Path, asset_license_map: Path | None):
    if epub_path.stat().st_size > MAX_ARCHIVE_BYTES:
        raise ValueError("EPUB exceeds archive-size safety limit.")
    source_config = json.loads(source_config_path.read_text("utf-8"))
    publication_config = source_config.get("publication", {})
    source_url = source_config.get("sourceUrl")
    attribution = source_config.get("attribution")
    license_data = source_config.get("license")
    publication_id = source_config.get("publicationId")
    if not isinstance(publication_config, dict) or not isinstance(publication_id, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", publication_id) or not source_url or not attribution or not isinstance(license_data, dict) or not license_data.get("identifier"):
        raise ValueError("Source config must include a stable publicationId, sourceUrl, attribution, license.identifier, and publication metadata.")
    license_data = {"name": license_data["identifier"], **license_data, "attribution": attribution}
    with zipfile.ZipFile(epub_path) as archive:
        opf_path, package, manifest, files = read_package(archive)
        metadata = {}
        external_identifiers = []
        for element in package.iter():
            key = local_name(element.tag)
            if key in {"title", "publisher", "date", "language", "creator", "identifier", "subject", "description"} and (element.text or "").strip():
                metadata.setdefault(key, []).append(normalize_text(element.text))
                if key == "identifier":
                    scheme = element.attrib.get("scheme") or element.attrib.get("{http://www.idpf.org/2007/opf}scheme") or "EPUB identifier"
                    external_identifiers.append({"scheme": scheme, "value": normalize_text(element.text)})
        title = publication_config.get("title") or (metadata.get("title") or [epub_path.stem])[0]
        authors = publication_config.get("authors") or metadata.get("creator", [])
        publisher = publication_config.get("publisher") or (metadata.get("publisher") or ["EPUB publisher"])[0]
        published_at = publication_config.get("publishedAt") or (metadata.get("date") or [None])[0]
        subjects = publication_config.get("subjects") or metadata.get("subject", [])
        source_hash = hashlib.sha256(epub_path.read_bytes()).hexdigest()
        edition_id = versioned_edition_id(publication_id, source_hash, int(source_config.get("ingestRevision", 1)))
        asset_map = json.loads(asset_license_map.read_text("utf-8")) if asset_license_map else {}
        if not isinstance(asset_map, dict):
            raise ValueError("Asset license map must be a JSON object keyed by EPUB path.")
        warnings: list[str] = []
        assets: list[dict] = []
        asset_bytes: dict[str, bytes] = {}
        document_data = {}
        spine = next((element for element in package.iter() if local_name(element.tag) == "spine"), None)
        if spine is None:
            raise ValueError("EPUB package has no reading-order spine.")
        for ref in spine:
            if local_name(ref.tag) != "itemref":
                continue
            item = manifest.get(ref.attrib.get("idref", ""))
            if not item or item.get("media-type") != "application/xhtml+xml":
                if item:
                    warnings.append(f"Skipped unsupported spine media type {item.get('media-type')} at {item['path']}.")
                continue
            node_id = stable_id("node", f"{publication_id}:{edition_id}:{item['path']}", length=32)
            try:
                document_data[item["path"]] = (node_id, *extract_document(archive, item["path"], node_id, asset_map, warnings, assets, asset_bytes))
            except (ET.ParseError, KeyError) as exc:
                warnings.append(f"Skipped unreadable XHTML document {item['path']}: {exc}.")

        nav = next((item for item in manifest.values() if "nav" in item.get("properties", "").split()), None)
        toc_nodes = []
        if nav:
            try:
                nav_root = ET.fromstring(archive.read(nav["path"]))
                toc = next((element for element in nav_root.iter() if local_name(element.tag) == "nav" and "toc" in (element.attrib.get("{http://www.idpf.org/2007/ops}type", "") + " " + element.attrib.get("epub:type", ""))), None)
                if toc is not None:
                    ol = next((child for child in toc if local_name(child.tag) == "ol"), None)
                    toc_nodes = [build_nav_node(li, nav["path"], document_data, source_url, license_data, publication_id, edition_id) for li in (list(ol) if ol is not None else []) if local_name(li.tag) == "li"]
            except (ET.ParseError, KeyError) as exc:
                warnings.append(f"Could not read EPUB navigation document: {exc}.")
        if not toc_nodes:
            toc_nodes = [{"id": data[0], "stableAnchor": data[0], "title": PurePosixPath(path).stem.replace("-", " ").title(), "kind": "chapter", "sourceUrl": source_url, "license": license_data, "blocks": data[1], "children": []} for path, data in document_data.items()]
            warnings.append("EPUB navigation was unavailable; spine documents were used in reading order.")

        passages = []
        sections_dir = output_dir / "editions" / edition_id / "sections"
        sections_dir.mkdir(parents=True, exist_ok=True)
        expected_sections = set()
        for node in walk_nodes(toc_nodes):
            node.pop("_sourcePath", None)
            blocks = node.pop("blocks", [])
            if blocks:
                section_path = f"editions/{edition_id}/sections/{node['id']}.json"
                node["contentPath"] = section_path
                expected_sections.add(node["id"] + ".json")
                (sections_dir / (node["id"] + ".json")).write_text(json.dumps({"contentNodeId": node["id"], "editionId": edition_id, "sourceArtifactSha256": source_hash, "blocks": blocks}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
            for block in blocks:
                passage = passage_from_block(edition_id=edition_id, node_id=node["id"], block=block, source_url=source_url, attribution=attribution, license_data=license_data)
                if passage:
                    passages.append(passage)
        for stale_section in sections_dir.glob("*.json"):
            if stale_section.name not in expected_sections:
                stale_section.unlink()
        node_count = sum(1 for _ in walk_nodes(toc_nodes))
        status = "needs-review" if warnings else "complete"
        edition = {"id": edition_id, "publicationId": publication_id, "version": str(published_at or source_hash[:12]), "publishedAt": published_at, "importedAt": "reproducible-import", "sourceUrl": source_url, "sourceArtifactSha256": source_hash, "sourceArtifactName": epub_path.name, "language": publication_config.get("language") or (metadata.get("language") or ["en"])[0], "academicLevel": publication_config.get("academicLevel"), "content": toc_nodes, "assets": assets, "searchIndexPath": f"editions/{edition_id}/search-index.json", "importReport": {"status": status, "nodeCount": node_count, "passageCount": len(passages), "assetCount": len(assets), "warnings": sorted(set(warnings))}}
        identifiers = publication_config.get("externalIdentifiers", external_identifiers)
        isbn = publication_config.get("isbn")
        if not isbn:
            isbn = next((match.group(0) for item in identifiers if (match := re.search(r"(?<![0-9X])(?:97[89][ -]?)?(?:[0-9][ -]?){9}[0-9X](?![0-9X])", item.get("value", ""), re.I))), None)
        publication = {"id": publication_id, "title": title, "subtitle": publication_config.get("subtitle") or (metadata.get("description") or [None])[0], "authors": authors, "publisher": publisher, "publishedAt": published_at, "subjects": subjects, "tags": publication_config.get("tags", []), "language": publication_config.get("language") or (metadata.get("language") or ["en"])[0], "academicLevel": publication_config.get("academicLevel"), "sourceUrl": source_url, "license": license_data, "editionIds": [edition_id], "isbn": isbn, "externalIdentifiers": identifiers}
        edition_path = output_dir / "editions" / edition_id / "edition.json"
        write_json(edition_path, edition)
        search_path = output_dir / "editions" / edition_id / "search-index.json"
        write_json(search_path, {"editionId": edition_id, "passages": passages}, indent=None)
        for path, data in asset_bytes.items():
            target = output_dir / path.removeprefix("/library/")
            target.parent.mkdir(parents=True, exist_ok=True)
            if not target.exists():
                target.write_bytes(data)
        merge_manifest(output_dir, publication, edition)
        manifest_path = output_dir / "manifest.json"
        return {"publication": publication, "edition": edition, "manifestPath": str(manifest_path), "editionPath": str(edition_path)}


def build_nav_node(li: ET.Element, nav_path: str, docs: dict, source_url: str, license_data: dict, publication_id: str, edition_id: str, depth: int = 0) -> dict:
    anchor = next((item for item in li.iter() if local_name(item.tag) == "a" and item.attrib.get("href")), None)
    title = normalize_text("".join(anchor.itertext())) if anchor is not None else "Untitled section"
    href = anchor.attrib.get("href", "") if anchor is not None else ""
    source_path, fragment = resolve_member(nav_path, href) if href else ("", "")
    children = [build_nav_node(child, nav_path, docs, source_url, license_data, publication_id, edition_id, depth + 1) for ol in li if local_name(ol.tag) == "ol" for child in ol if local_name(child.tag) == "li"]
    doc = docs.get(source_path)
    node_id = stable_id("node", f"{publication_id}:{edition_id}:{source_path}#{fragment}", length=32)
    blocks = deepcopy(doc[1]) if doc else []
    if fragment and blocks:
        start = next((index for index, block in enumerate(blocks) if block.get("sourceAnchor") == fragment), None)
        if start is not None:
            level = blocks[start].get("level", 1)
            end = next((index for index in range(start + 1, len(blocks)) if blocks[index].get("type") == "heading" and blocks[index].get("level", 1) <= level), len(blocks))
            blocks = blocks[start:end]
    for index, block in enumerate(blocks):
        block["id"] = stable_id("block", f"{node_id}:{index}:{block.get('sourceAnchor', block.get('type', 'block'))}")
        block.pop("sourceAnchor", None)
    normalized_title = title.lower().strip()
    if normalized_title in {"cover", "title page", "copyright", "table of contents", "contents", "preface", "foreword", "about this guide"}:
        kind = "front-matter"
    elif normalized_title.startswith(("appendix", "references", "bibliography", "index", "glossary", "acknowledgments", "acknowledgements")):
        kind = "back-matter"
    elif depth == 0:
        kind = "part" if "part" in title.lower() else "chapter"
    elif depth == 1:
        kind = "section"
    else:
        kind = "subsection"
    return {"id": node_id, "stableAnchor": f"{node_id}-{fragment}" if fragment else node_id, "title": title, "kind": kind, "sourceUrl": source_url, "license": license_data, "blocks": blocks, "children": children, "_sourcePath": source_path if doc else ""}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("epub", type=Path, help="Path to the reviewed EPUB source artifact")
    parser.add_argument("--output", type=Path, default=Path("apps/lycium-web/public/library"))
    parser.add_argument("--source-config", type=Path, required=True, help="Verified publication metadata and license JSON")
    parser.add_argument("--asset-license-map", type=Path, help="Reviewed JSON map of EPUB member paths to asset license and attribution")
    args = parser.parse_args()
    try:
        result = import_epub(args.epub, args.output, args.source_config, args.asset_license_map)
    except (OSError, ValueError, zipfile.BadZipFile, ET.ParseError, json.JSONDecodeError) as exc:
        print(f"EPUB import failed: {exc}", file=sys.stderr)
        return 1
    report = result["edition"]["importReport"]
    print(json.dumps({"publicationId": result["publication"]["id"], "editionId": result["edition"]["id"], "nodes": report["nodeCount"], "passages": report["passageCount"], "assets": report["assetCount"], "warnings": report["warnings"], "manifest": result["manifestPath"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
