"""Exact-document rights policy for automatically distributable Library sources."""

from __future__ import annotations

import re


def recognized_license(uri: str | None) -> str | None:
    if uri == "https://creativecommons.org/publicdomain/zero/1.0/":
        return "CC0-1.0"
    match = re.fullmatch(r"https://creativecommons\.org/licenses/(by|by-sa)/(1\.0|2\.0|2\.5|3\.0|4\.0)/", uri or "")
    if not match:
        return None
    family, version = match.groups()
    return f"CC-{family.upper()}-{version}"


def pdf_format(source: dict) -> dict | None:
    forms = source.get("formats", [])
    pdf_forms = [f for f in forms if f.get("url") and ("pdf" in str(f.get("type", "")).lower() or str(f.get("url", "")).lower().split("?")[0].endswith(".pdf"))]
    if not pdf_forms:
        return None
    return max(pdf_forms, key=lambda form: (
        bool(form.get("licenseUri")),
        form.get("delivery") != "landing_page",
        str(form.get("type", "")).lower() == "application/pdf",
        str(form.get("url", "")).lower().split("?")[0].endswith(".pdf"),
    ))


def exact_license(source: dict, selected_format: dict | None = None) -> tuple[bool, dict]:
    form = selected_format or pdf_format(source)
    uri = (form or {}).get("licenseUri") or source.get("resolvedDocumentLicenseUri")
    expected = recognized_license(uri)
    declared = source.get("license", {}).get("url") or source.get("resolvedDocumentLicenseUri")
    if expected and uri == declared:
        return True, {
            "kind": "exact_document_license_uri", "license": expected,
            "licenseUri": uri, "evidenceUrl": source.get("licenseEvidenceUrl") or source.get("catalogUrl"),
            "documentUrl": (form or {}).get("url"), "sourceField": "selected original document rights URI",
        }
    return False, {
        "kind": "rights_blocker", "reason": "No matching exact-version redistribution license URI on selected document",
        "evidenceUrl": source.get("licenseEvidenceUrl") or source.get("catalogUrl"),
    }
