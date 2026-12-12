#!/usr/bin/env python3
"""Fetch an approved, rights-cleared PDF and prepare a library-v1 import bundle."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener


class ApprovedRedirects(HTTPRedirectHandler):
    def __init__(self, allowed_hosts: set[str]) -> None:
        self.allowed_hosts = allowed_hosts

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urlparse(newurl)
        if parsed.scheme != "https" or (parsed.hostname or "").lower() not in self.allowed_hosts:
            raise ValueError(f"Refusing redirect outside approved HTTPS hosts: {newurl}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fail(message: str) -> None:
    print(message, file=sys.stderr)
    raise SystemExit(1)


def download(config: dict, destination: Path) -> tuple[int, str]:
    source = config["download"]
    parsed = urlparse(source["url"])
    allowed_hosts = {host.lower() for host in source["allowedHosts"]}
    if parsed.scheme != "https" or (parsed.hostname or "").lower() not in allowed_hosts:
        fail("Source URL must use HTTPS and an explicitly approved host.")
    max_bytes = int(source["maxBytes"])
    if not 0 < max_bytes <= 25_000_000:
        fail("Managed acquisition size limit must be between 1 byte and 25 MB.")

    opener = build_opener(ApprovedRedirects(allowed_hosts))
    request = Request(source["url"], headers={
        "Accept": "application/pdf,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": config["publication"]["sourceUrl"],
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    })
    digest = hashlib.sha256()
    total = 0
    try:
        with opener.open(request, timeout=45) as response, destination.open("wb") as output:
            content_type = response.headers.get_content_type()
            if content_type not in {"application/pdf", "application/octet-stream"}:
                fail(f"Unexpected document content type: {content_type}")
            while chunk := response.read(128 * 1024):
                total += len(chunk)
                if total > max_bytes:
                    fail(f"Document exceeds configured {max_bytes}-byte limit.")
                digest.update(chunk)
                output.write(chunk)
    except (HTTPError, URLError, TimeoutError, ValueError, OSError) as error:
        destination.unlink(missing_ok=True)
        fail(f"Approved source download failed: {error}")

    with destination.open("rb") as pdf:
        if pdf.read(5) != b"%PDF-":
            destination.unlink(missing_ok=True)
            fail("Downloaded artifact does not have a PDF signature.")

    actual_hash = digest.hexdigest()
    if actual_hash != config["edition"]["sha256"]:
        destination.unlink(missing_ok=True)
        fail(f"SHA-256 mismatch: expected {config['edition']['sha256']}, got {actual_hash}")
    return total, actual_hash


def make_manifest(config: dict, byte_count: int) -> dict:
    publication = config["publication"]
    edition_config = config["edition"]
    edition_id = edition_config["id"]
    pdf_name = Path(edition_config["originalDocumentPath"]).name
    content_id = f"{edition_id}-original-document"
    edition = {
        "id": edition_id,
        "publicationId": publication["id"],
        "version": edition_config["version"],
        "publishedAt": edition_config["publishedAt"],
        "importedAt": "approved-managed-acquisition",
        "sourceUrl": edition_config["sourceUrl"],
        "sourceArtifactSha256": edition_config["sha256"],
        "sourceArtifactBytes": byte_count,
        "language": publication.get("language", "en"),
        "academicLevel": publication.get("academicLevel"),
        "status": "published",
        "originalDocumentRedistributable": True,
        "originalDocumentPath": pdf_name,
        "content": [{
            "id": content_id,
            "stableAnchor": content_id,
            "title": "Original textbook",
            "kind": "chapter",
            "sourcePage": 1,
            "sourceUrl": publication["sourceUrl"],
            "license": publication["license"],
            "children": [],
        }],
        "assets": [],
        "importReport": {
            "status": "complete",
            "nodeCount": 1,
            "passageCount": 0,
            "assetCount": 1,
            "sourcePageCount": edition_config["pageCount"],
            "textPageCount": 0,
            "warnings": ["Original PDF is canonical; no extracted page text or bookmark enrichment is included."],
        },
    }
    return {"contractVersion": "library-v1", "publications": [publication], "editions": [edition]}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--source-artifact-dir", type=Path, required=True)
    args = parser.parse_args()

    config = json.loads(args.config.read_text(encoding="utf-8"))
    edition_id = config["edition"]["id"]
    if not re.fullmatch(r"[a-z0-9-]+", edition_id):
        fail("Edition ID must contain lowercase letters, digits, and hyphens only.")
    source_artifacts = args.source_artifact_dir.resolve()
    source_artifacts.mkdir(parents=True, exist_ok=True)
    pdf_path = source_artifacts / Path(config["edition"]["originalDocumentPath"]).name
    byte_count, digest = download(config, pdf_path)
    if digest != config["edition"]["sha256"]:
        fail("Internal digest check failed.")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = args.output_dir / "manifest.json"
    manifest_path.write_text(json.dumps(make_manifest(config, byte_count), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"publicationId": config["publication"]["id"], "editionId": edition_id, "bytes": byte_count, "sha256": digest, "pageCount": config["edition"]["pageCount"], "manifest": str(manifest_path), "pdf": str(pdf_path)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
