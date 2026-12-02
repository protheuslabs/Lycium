#!/usr/bin/env python3
"""Import a reviewed Pressbooks EPUB into Lycium's static Library format.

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
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

MAX_ARCHIVE_BYTES = 256 * 1024 * 1024
MAX_EXPANDED_BYTES = 512 * 1024 * 1024
MAX_ENTRY_BYTES = 64 * 1024 * 1024
MAX_ENTRIES = 12_000
BLOCK_TAGS = {"p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "math"}
INLINE_TAGS = {"a", "abbr", "b", "br", "code", "em", "i", "math", "mfrac", "mi", "mn", "mo", "mrow", "msup", "msub", "msubsup", "q", "s", "small", "span", "strong", "sub", "sup", "var"}
DROP_TAGS = {"script", "style", "iframe", "object", "embed", "form", "input", "video", "audio"}


def local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def stable_id(prefix: str, value: str) -> str:
    return f"{prefix}-{hashlib.sha256(value.encode('utf-8')).hexdigest()[:16]}"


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
    text = " ".join("".join(element.itertext()).split())
    level = int(tag[1]) if len(tag) == 2 and tag.startswith("h") and tag[1].isdigit() else None
    kind = "heading" if level else "equation" if tag == "math" else "paragraph"
    block = {"id": stable_id("block", f"{node_id}:{index}:{kind}"), "type": kind, "text": text, "html": safe_inline(element)}
    if level:
        block["level"] = level
    return block, text or None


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
                items = [" ".join("".join(li.itertext()).split()) for li in child if local_name(li.tag) == "li"]
                blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:list"), "type": "list", "items": items})
                texts.extend(item for item in items if item)
                continue
            if tag == "table":
                rows = []
                for tr in child.iter():
                    if local_name(tr.tag) == "tr":
                        cells = [" ".join("".join(cell.itertext()).split()) for cell in tr if local_name(cell.tag) in {"td", "th"}]
                        if cells:
                            rows.append(cells)
                if rows:
                    has_header = any(local_name(cell.tag) == "th" for row in child.iter() if local_name(row.tag) == "tr" for cell in row)
                    blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:table"), "type": "table", "headers": rows[0] if has_header else [], "rows": rows[1:] if has_header else rows})
                    texts.extend(" | ".join(row) for row in rows)
                continue
            if tag == "figure":
                caption = " ".join("".join(item.itertext()).split() for item in child.iter() if local_name(item.tag) == "figcaption")
                caption = " ".join(caption)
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
                    asset_id = f"asset-{digest[:16]}"
                    output_path = f"/library/assets/{digest}{suffix}"
                    attribution = str(details["attribution"])
                    assets.append({"id": asset_id, "contentNodeId": node_id, "path": output_path, "mediaType": mimetypes.guess_type(image_path)[0] or "application/octet-stream", "sha256": digest, "alt": image.attrib.get("alt", ""), "caption": caption, "attribution": attribution, "license": {"identifier": license_id, "name": license_id, "url": details.get("licenseUrl"), "attribution": attribution}})
                    asset_bytes[output_path] = data
                    blocks.append({"id": stable_id("block", f"{node_id}:{len(blocks)}:{asset_id}"), "type": "figure", "assetId": asset_id, "caption": caption, "alt": image.attrib.get("alt", ""), "attribution": attribution})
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


def import_epub(epub_path: Path, output_dir: Path, source_url: str, attribution: str, license_name: str, asset_license_map: Path | None):
    if epub_path.stat().st_size > MAX_ARCHIVE_BYTES:
        raise ValueError("EPUB exceeds archive-size safety limit.")
    with zipfile.ZipFile(epub_path) as archive:
        opf_path, package, manifest, files = read_package(archive)
        metadata = {}
        for element in package.iter():
            key = local_name(element.tag)
            if key in {"title", "publisher", "date", "language", "creator", "identifier"} and (element.text or "").strip():
                metadata.setdefault(key, []).append(" ".join(element.text.split()))
        title = (metadata.get("title") or [epub_path.stem])[0]
        source_hash = hashlib.sha256(epub_path.read_bytes()).hexdigest()
        publication_id = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-") or "pressbooks-publication"
        edition_id = f"{publication_id}-{source_hash[:12]}"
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
            node_id = stable_id("node", item["path"])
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
                    toc_nodes = [build_nav_node(li, nav["path"], document_data, source_url) for li in (list(ol) if ol is not None else []) if local_name(li.tag) == "li"]
            except (ET.ParseError, KeyError) as exc:
                warnings.append(f"Could not read EPUB navigation document: {exc}.")
        if not toc_nodes:
            toc_nodes = [{"id": data[0], "stableAnchor": data[0], "title": PurePosixPath(path).stem.replace("-", " ").title(), "kind": "chapter", "sourceUrl": source_url, "blocks": data[1], "children": []} for path, data in document_data.items()]
            warnings.append("EPUB navigation was unavailable; spine documents were used in reading order.")

        passages = []
        for node in walk_nodes(toc_nodes):
            source_path = node.pop("_sourcePath", "")
            if source_path and source_path in document_data:
                _node_id, _blocks, texts = document_data[source_path]
                for index, text in enumerate(texts):
                    anchor = f"{node['stableAnchor']}-p{index + 1}"
                    passages.append({"id": stable_id("passage", f"{node['id']}:{index}:{text}"), "contentNodeId": node["id"], "stableAnchor": anchor, "text": text, "sourceUrl": source_url, "attribution": attribution, "license": {"identifier": license_name, "name": license_name, "attribution": attribution}})
        node_count = sum(1 for _ in walk_nodes(toc_nodes))
        status = "needs-review" if warnings else "complete"
        edition = {"id": edition_id, "publicationId": publication_id, "version": (metadata.get("date") or [source_hash[:12]])[0], "publishedAt": (metadata.get("date") or [None])[0], "importedAt": "reproducible-import", "sourceUrl": source_url, "sourceArtifactSha256": source_hash, "language": (metadata.get("language") or ["en"])[0], "content": toc_nodes, "passages": passages, "assets": assets, "importReport": {"status": status, "nodeCount": node_count, "passageCount": len(passages), "assetCount": len(assets), "warnings": sorted(set(warnings))}}
        publication = {"id": publication_id, "title": title, "authors": metadata.get("creator", []), "publisher": (metadata.get("publisher") or ["Pressbooks publication"])[0], "publishedAt": (metadata.get("date") or [None])[0], "subjects": [], "language": (metadata.get("language") or ["en"])[0], "sourceUrl": source_url, "license": {"identifier": license_name, "name": license_name, "attribution": attribution}, "editionIds": [edition_id]}
        edition_path = output_dir / "editions" / f"{edition_id}.json"
        edition_path.parent.mkdir(parents=True, exist_ok=True)
        edition_path.write_text(json.dumps(edition, ensure_ascii=False, indent=2) + "\n", "utf-8")
        for path, data in asset_bytes.items():
            target = output_dir / path.removeprefix("/library/")
            target.parent.mkdir(parents=True, exist_ok=True)
            if not target.exists():
                target.write_bytes(data)
        manifest_path = output_dir / "manifest.json"
        current = json.loads(manifest_path.read_text("utf-8")) if manifest_path.exists() else {"contractVersion": "library-v1", "publications": [], "editions": []}
        previous_publication = next((item for item in current["publications"] if item.get("id") == publication_id), None)
        if previous_publication:
            publication["editionIds"] = list(dict.fromkeys([*previous_publication.get("editionIds", []), edition_id]))
        current["publications"] = [item for item in current["publications"] if item.get("id") != publication_id] + [publication]
        current["editions"] = [item for item in current["editions"] if item.get("id") != edition_id] + [{"id": edition_id, "publicationId": publication_id, "version": edition["version"], "path": f"editions/{edition_id}.json", "sourceArtifactSha256": source_hash}]
        manifest_path.parent.mkdir(parents=True, exist_ok=True)
        manifest_path.write_text(json.dumps(current, ensure_ascii=False, indent=2) + "\n", "utf-8")
        return {"publication": publication, "edition": edition, "manifestPath": str(manifest_path), "editionPath": str(edition_path)}


def build_nav_node(li: ET.Element, nav_path: str, docs: dict, source_url: str) -> dict:
    anchor = next((item for item in li.iter() if local_name(item.tag) == "a" and item.attrib.get("href")), None)
    title = " ".join("".join(anchor.itertext()).split()) if anchor is not None else "Untitled section"
    href = anchor.attrib.get("href", "") if anchor is not None else ""
    source_path, fragment = resolve_member(nav_path, href) if href else ("", "")
    children = [build_nav_node(child, nav_path, docs, source_url) for ol in li if local_name(ol.tag) == "ol" for child in ol if local_name(child.tag) == "li"]
    doc = docs.get(source_path)
    node_id = stable_id("node", f"{source_path}#{fragment}")
    return {"id": node_id, "stableAnchor": f"{node_id}-{fragment}" if fragment else node_id, "title": title, "kind": "chapter" if not children else "part", "sourceUrl": source_url, "blocks": doc[1] if doc else [], "children": children, "_sourcePath": source_path if doc else ""}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("epub", type=Path, help="Path to the reviewed EPUB source artifact")
    parser.add_argument("--output", type=Path, default=Path("apps/lycium-web/public/library"))
    parser.add_argument("--source-url", required=True, help="Canonical publication URL")
    parser.add_argument("--attribution", required=True, help="Verified book-level attribution")
    parser.add_argument("--license", default="CC-BY-4.0", help="Verified book-level license identifier")
    parser.add_argument("--asset-license-map", type=Path, help="Reviewed JSON map of EPUB member paths to asset license and attribution")
    args = parser.parse_args()
    try:
        result = import_epub(args.epub, args.output, args.source_url, args.attribution, args.license, args.asset_license_map)
    except (OSError, ValueError, zipfile.BadZipFile, ET.ParseError, json.JSONDecodeError) as exc:
        print(f"EPUB import failed: {exc}", file=sys.stderr)
        return 1
    report = result["edition"]["importReport"]
    print(json.dumps({"publicationId": result["publication"]["id"], "editionId": result["edition"]["id"], "nodes": report["nodeCount"], "passages": report["passageCount"], "assets": report["assetCount"], "warnings": report["warnings"], "manifest": result["manifestPath"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
