"""Narrow, evidence-preserving provider resolvers for acquisition candidates."""

from __future__ import annotations

import json
import re
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request

ZENODO_RECORD = re.compile(r"^/records/(\d+)(?:/|$)")
ZENODO_LICENSES = {
    "cc-by-1.0": "https://creativecommons.org/licenses/by/1.0/",
    "cc-by-2.0": "https://creativecommons.org/licenses/by/2.0/",
    "cc-by-2.5": "https://creativecommons.org/licenses/by/2.5/",
    "cc-by-3.0": "https://creativecommons.org/licenses/by/3.0/",
    "cc-by-4.0": "https://creativecommons.org/licenses/by/4.0/",
    "cc-by-sa-1.0": "https://creativecommons.org/licenses/by-sa/1.0/",
    "cc-by-sa-2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "cc-by-sa-2.5": "https://creativecommons.org/licenses/by-sa/2.5/",
    "cc-by-sa-3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "cc-by-sa-4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
    "cc0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
}


def _json_get(url: str, *, opener, is_public_https, rate_limit, timeout: float) -> dict:
    if not is_public_https(url):
        raise ValueError("metadata URL is not public HTTPS")
    rate_limit(url)
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "Lycium-Library-Acquisition/1.0"})
    with opener().open(request, timeout=timeout) as response:
        final_url = response.geturl()
        if response.status != 200 or not is_public_https(final_url):
            raise ValueError("metadata endpoint returned an unsafe or non-200 response")
        payload = response.read(2 * 1024 * 1024 + 1)
        if len(payload) > 2 * 1024 * 1024:
            raise ValueError("provider metadata exceeded the 2 MiB response cap")
    value = json.loads(payload)
    if not isinstance(value, dict):
        raise ValueError("provider metadata was not a JSON object")
    return value


def resolve_zenodo_pdf(candidate: dict, *, opener, is_public_https, rate_limit, timeout: float) -> dict | None:
    """Resolve OTL Zenodo landing records to a specific PDF and record license."""
    if candidate.get("provider") != "open_textbook_library":
        return None
    for source_format in candidate.get("formats", []):
        link = str(source_format.get("url") or "")
        parsed = urlsplit(link)
        match = ZENODO_RECORD.match(parsed.path)
        if parsed.scheme != "https" or parsed.hostname not in {"zenodo.org", "www.zenodo.org"} or not match:
            continue
        record_id = match.group(1)
        metadata_url = f"https://zenodo.org/api/records/{record_id}"
        try:
            record = _json_get(metadata_url, opener=opener, is_public_https=is_public_https, rate_limit=rate_limit, timeout=timeout)
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
            return {"candidate": candidate, "evidence": {"kind": "provider_resolution_failure", "provider": "zenodo", "metadataUrl": metadata_url, "reason": str(exc)[:200]}}

        metadata = record.get("metadata") or {}
        license_info = metadata.get("license") or {}
        license_id = str(license_info.get("id") or "").strip().lower()
        license_uri = ZENODO_LICENSES.get(license_id)
        files = record.get("files") or []
        pdfs = [entry for entry in files if str(entry.get("key") or "").lower().endswith(".pdf")]
        if len(pdfs) != 1:
            return {"candidate": candidate, "evidence": {"kind": "provider_resolution_review", "provider": "zenodo", "metadataUrl": metadata_url, "reason": "record must contain exactly one unambiguous PDF", "pdfFileCount": len(pdfs)}}
        item = pdfs[0]
        # Zenodo's API /content route supports Range but returned HTTP 406 for
        # an ordinary full-file request in local verification. The public
        # record download URL serves the same checksummed original as HTTP 200.
        pdf_url = f"https://zenodo.org/records/{record_id}/files/{quote(str(item.get('key') or ''), safe='')}?download=1"
        if not pdf_url or not license_uri:
            return {"candidate": candidate, "evidence": {"kind": "provider_resolution_review", "provider": "zenodo", "metadataUrl": metadata_url, "reason": "exact supported license URI or original PDF URL is missing", "licenseId": license_id or None}}
        resolved_format = {
            "type": "application/pdf", "url": pdf_url, "licenseUri": license_uri,
            "sizeBytes": item.get("size"), "checksum": item.get("checksum"),
            "checksumAlgorithm": "MD5" if str(item.get("checksum", "")).lower().startswith("md5:") else "SHA256",
            "sourceLandingPage": link, "metadataUrl": metadata_url,
        }
        if isinstance(resolved_format["checksum"], str) and ":" in resolved_format["checksum"]:
            resolved_format["checksum"] = resolved_format["checksum"].split(":", 1)[1]
        updated = dict(candidate)
        updated["formats"] = [*candidate.get("formats", []), resolved_format]
        updated["resolvedDocumentLicenseUri"] = license_uri
        updated["licenseEvidenceUrl"] = metadata_url
        updated["providerResolution"] = {
            "provider": "zenodo", "recordId": record_id, "metadataUrl": metadata_url,
            "licenseId": license_id, "licenseUri": license_uri,
            "documentKey": item.get("key"), "documentChecksum": item.get("checksum"),
            "documentSizeBytes": item.get("size"), "documentUrl": pdf_url,
        }
        return {"candidate": updated, "evidence": {"kind": "provider_document_resolution", **updated["providerResolution"], "verified": True}}
    return None


def resolve_provider_document(candidate: dict, **kwargs) -> dict | None:
    return resolve_zenodo_pdf(candidate, **kwargs)
