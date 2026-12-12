"""Small standard-library helpers shared by Library metadata adapters."""

from __future__ import annotations

import json
import os
import re
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

USER_AGENT = "Lycium-Library/1.0 (+https://lycium.protheuslabs.com; contact: library@protheuslabs.com)"
MAX_FEED_BYTES = 350_000_000


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:100] or "untitled"


def cache_feed(url: str, filename: str, cache_dir: Path, ttl_seconds: int, max_bytes: int = MAX_FEED_BYTES) -> Path:
    cache_dir.mkdir(parents=True, exist_ok=True)
    target = cache_dir / filename
    if target.is_file() and time.time() - target.stat().st_mtime < ttl_seconds:
        return target

    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json, application/gzip, text/csv, */*"})
    temp_path: Path | None = None
    try:
        with urlopen(request, timeout=60) as response:
            length = response.headers.get("Content-Length")
            if length and int(length) > max_bytes:
                raise ValueError(f"Provider feed exceeds configured {max_bytes}-byte limit.")
            with tempfile.NamedTemporaryFile(dir=cache_dir, prefix=f".{filename}.", delete=False) as output:
                temp_path = Path(output.name)
                total = 0
                while chunk := response.read(256 * 1024):
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError(f"Provider feed exceeded configured {max_bytes}-byte limit.")
                    output.write(chunk)
        os.replace(temp_path, target)
        return target
    except Exception:
        if temp_path:
            temp_path.unlink(missing_ok=True)
        raise


def creative_commons_license(uri: str | None) -> dict:
    """Parse well-known CC URLs without treating unknown strings as cleared rights."""
    value = (uri or "").strip()
    match = re.search(r"creativecommons\.org/licenses/(by(?:-sa|-nd)?(?:-nc)?|by-nc(?:-sa|-nd)?|zero)/([0-9.]+)", value, re.I)
    if not match and "creativecommons.org/publicdomain/zero/" in value.lower():
        match = re.search(r"zero/([0-9.]+)", value, re.I)
    if not match:
        return {
            "identifier": "UNRESOLVED",
            "name": value or "No machine-readable license URI",
            "url": value or None,
            "review": "manual_review_required",
            "permissions": {"link": True, "displayExternal": "provider_terms_review", "redistribute": None, "adapt": None, "commercial": None, "index": "review", "aiProcessing": "not_assessed"},
        }

    code, version = match.groups()
    code = code.lower()
    if code == "zero":
        identifier, name = f"CC0-{version}", f"Creative Commons CC0 {version}"
        nc = nd = False
    else:
        identifier = "CC-" + code.upper() + "-" + version
        name = f"Creative Commons {code.upper()} {version}"
        nc, nd = "nc" in code, "nd" in code
    return {
        "identifier": identifier,
        "name": name,
        "url": value,
        "review": "exact_license_uri_present",
        "permissions": {
            "link": True,
            "displayExternal": "provider_terms_review",
            "redistribute": True,
            "adapt": not nd,
            "commercial": not nc,
            "index": "license_and_provider_terms_review",
            "aiProcessing": "not_assessed",
        },
    }


def candidate_priority(candidate: dict) -> str:
    license_data = candidate.get("license") or {}
    if license_data.get("identifier") == "UNRESOLVED":
        return "rights_verification_pending"
    formats = candidate.get("formats") or []
    if any(item.get("url") and item.get("delivery") in {"probe_required", "range_probe_required"} for item in formats):
        return "document_resolved"
    return "document_resolution_pending"


def write_json(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
