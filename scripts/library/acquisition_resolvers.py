"""Narrow, evidence-preserving provider resolvers for acquisition candidates."""

from __future__ import annotations

import json
from html.parser import HTMLParser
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

try:
    from .acquisition_rights import recognized_license
except ImportError:
    from acquisition_rights import recognized_license


class _LicenseLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.uris: set[str] = set()

    def handle_starttag(self, tag: str, attrs):
        values = dict(attrs)
        href = values.get("href", "")
        parsed = urlsplit(href)
        if parsed.hostname == "creativecommons.org" and parsed.path:
            uri = f"https://creativecommons.org{parsed.path.rstrip('/')}/"
            if recognized_license(uri):
                self.uris.add(uri)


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
        if not pdf_url:
            return {"candidate": candidate, "evidence": {"kind": "provider_resolution_review", "provider": "zenodo", "metadataUrl": metadata_url, "reason": "original PDF URL is missing", "licenseId": license_id or None}}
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
        if license_uri:
            updated["resolvedDocumentLicenseUri"] = license_uri
            updated["licenseEvidenceUrl"] = metadata_url
        updated["providerResolution"] = {
            "provider": "zenodo", "recordId": record_id, "metadataUrl": metadata_url,
            "licenseId": license_id, "licenseUri": license_uri,
            "documentKey": item.get("key"), "documentChecksum": item.get("checksum"),
            "documentSizeBytes": item.get("size"), "documentUrl": pdf_url,
            "documentVerified": True, "rightsVerified": bool(license_uri),
        }
        return {"candidate": updated, "evidence": {"kind": "provider_document_resolution", **updated["providerResolution"], "verified": bool(license_uri)}}
    return None


def resolve_otl_catalog_license(candidate: dict, *, opener, is_public_https, rate_limit, timeout: float) -> dict | None:
    """Read one OTL catalog page and bind its unique versioned license to its listed PDF."""
    if candidate.get("provider") != "open_textbook_library":
        return None
    catalog_url = str(candidate.get("catalogUrl") or "")
    parsed = urlsplit(catalog_url)
    expected_path = f"/opentextbooks/textbooks/{candidate.get('providerId')}"
    if parsed.scheme != "https" or parsed.hostname != "open.umn.edu" or parsed.path.rstrip("/") != expected_path:
        return None
    forms = [f for f in candidate.get("formats", []) if str(f.get("type", "")).lower() == "pdf" and str(f.get("url", "")).lower().split("?")[0].endswith(".pdf")]
    if len(forms) != 1:
        return None
    try:
        if not is_public_https(catalog_url):
            raise ValueError("catalog URL is not public HTTPS")
        rate_limit(catalog_url)
        request = Request(catalog_url, headers={"Accept": "text/html", "User-Agent": "Lycium-Library-Acquisition/1.0"})
        with opener().open(request, timeout=timeout) as response:
            final = urlsplit(response.geturl())
            if response.status != 200 or final.scheme != "https" or final.hostname != "open.umn.edu" or response.headers.get_content_type() != "text/html":
                raise ValueError("OTL catalog did not return its expected authoritative HTML page")
            body = response.read(1_000_000)
        parser = _LicenseLinks()
        parser.feed(body.decode("utf-8", "replace"))
    except (HTTPError, URLError, TimeoutError, OSError, ValueError) as exc:
        return {"candidate": candidate, "evidence": {"kind": "provider_resolution_failure", "provider": "open_textbook_library", "catalogUrl": catalog_url, "reason": str(exc)[:200]}}

    label = str((candidate.get("license") or {}).get("name") or "").lower().replace(" ", "").replace("-", "")
    if len(parser.uris) != 1:
        reason = "catalog page has no unique versioned compatible license link"
        return {"candidate": candidate, "evidence": {"kind": "provider_resolution_review", "provider": "open_textbook_library", "catalogUrl": catalog_url, "reason": reason, "licenseUris": sorted(parser.uris)}}
    uri = next(iter(parser.uris))
    identifier = recognized_license(uri)
    restricted_label = any(value in label for value in ("noncommercial", "noderivatives", "nd"))
    sharealike_uri = "/by-sa/" in uri
    label_matches = (("sharealike" in label) == sharealike_uri) if "attribution" in label else ("cc0" in label or "publicdomain" in label)
    if not identifier or restricted_label or not label_matches:
        return {"candidate": candidate, "evidence": {"kind": "provider_resolution_review", "provider": "open_textbook_library", "catalogUrl": catalog_url, "reason": "catalog license link conflicts with or is not supported by the provider's license label", "licenseLabel": label, "licenseUri": uri}}

    updated = dict(candidate)
    updated["formats"] = [dict(form, licenseUri=uri) if form is forms[0] else form for form in candidate.get("formats", [])]
    updated["resolvedDocumentLicenseUri"] = uri
    updated["licenseEvidenceUrl"] = catalog_url
    resolution = {"provider": "open_textbook_library", "catalogUrl": catalog_url, "documentUrl": forms[0]["url"], "licenseUri": uri, "license": identifier, "verified": True}
    updated["providerResolution"] = resolution
    return {"candidate": updated, "evidence": {"kind": "provider_document_resolution", **resolution}}


def resolve_provider_document(candidate: dict, **kwargs) -> dict | None:
    return resolve_zenodo_pdf(candidate, **kwargs) or resolve_otl_catalog_license(candidate, **kwargs)
