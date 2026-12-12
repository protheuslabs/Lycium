#!/usr/bin/env python3
"""Harvest bounded, resumable OAPEN book records from its official OAI-PMH API."""

from __future__ import annotations

import argparse
import json
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

from provider_common import USER_AGENT, creative_commons_license, slug, write_json

ENDPOINT = "https://library.oapen.org/oai/request"
SET = "com_20.500.12657_5"
NS = {"oai": "http://www.openarchives.org/OAI/2.0/", "x": "http://www.lyncode.com/xoai"}
MAX_BYTES = 15_000_000


def fields(node: ET.Element, name: str) -> list[str]:
    return [(field.text or "").strip() for field in node.findall(f".//x:field[@name='{name}']", NS) if (field.text or "").strip()]


def named(node: ET.Element, name: str) -> list[ET.Element]:
    return node.findall(f".//x:element[@name='{name}']", NS)


def dc_values(dc: ET.Element | None, name: str) -> list[str]:
    return [value for element in named(dc, name) for value in fields(element, "value")] if dc is not None else []


def parse_page(data: bytes) -> tuple[list[ET.Element], str | None]:
    root = ET.fromstring(data)
    error = root.find("oai:error", NS)
    if error is not None:
        raise ValueError(f"OAPEN OAI-PMH {error.attrib.get('code', 'error')}: {(error.text or '').strip()}")
    records = root.findall(".//oai:ListRecords/oai:record", NS)
    token_node = root.find(".//oai:ListRecords/oai:resumptionToken", NS)
    token = (token_node.text or "").strip() if token_node is not None else ""
    return records, token or None


def original_formats(record: ET.Element) -> list[dict]:
    result = []
    for bundle in named(record, "bundle"):
        if next(iter(fields(bundle, "name")), "").upper() != "ORIGINAL":
            continue
        for bitstream in named(bundle, "bitstream"):
            f = {key: next(iter(fields(bitstream, key)), "") for key in ("url", "format", "name", "rightsuri", "rights", "size", "checksum", "checksumAlgorithm")}
            media = f["format"].split(";", 1)[0].lower()
            if not f["url"].startswith("https://") or media not in {"application/pdf", "application/epub+zip", "application/epub"}:
                continue
            result.append({
                "type": media, "url": f["url"], "delivery": "probe_required",
                "filename": f["name"] or None,
                "sizeBytes": int(f["size"]) if f["size"].isdigit() else None,
                "checksum": f["checksum"] or None,
                "checksumAlgorithm": f["checksumAlgorithm"] or None,
                "licenseUri": f["rightsuri"] or None, "licenseLabel": f["rights"] or None,
            })
    return result


def normalize_record(record: ET.Element) -> dict | None:
    header = record.find("oai:header", NS)
    identifier_node = header.find("oai:identifier", NS) if header is not None else None
    identifier = (identifier_node.text or "").strip() if identifier_node is not None else ""
    provider_id = identifier.rsplit(":", 1)[-1]
    dc = record.find(".//x:element[@name='dc']", NS)
    titles = dc_values(dc, "title")
    if not identifier or not titles or "book" not in [x.casefold() for x in dc_values(dc, "type")]:
        return None

    formats = original_formats(record)
    license_uri = next((item["licenseUri"] for item in formats if item.get("licenseUri")), None)
    if not license_uri:
        license_uri = next(iter(dc_values(dc, "rights")), None)
    license_data = creative_commons_license(license_uri)
    handle = next((x for x in dc_values(dc, "uri") if "library.oapen.org/handle/" in x), "")
    oapen = next(iter(named(record, "oapen")), record)
    doi = next(iter(dc_values(oapen, "doi")), None)
    page_values = fields(next(iter(named(record, "pages")), record), "value")
    years = [x[:4] for x in dc_values(dc, "issued") if x[:4].isdigit()]
    authors = dc_values(dc, "creator") + dc_values(dc, "author")
    return {
        "provider": "oapen", "providerId": provider_id, "oaiIdentifier": identifier,
        "stablePublicationId": "oapen-" + slug(doi or provider_id), "title": titles[0],
        "subtitle": titles[1] if len(titles) > 1 else None,
        "authors": list(dict.fromkeys(authors)), "publisher": next(iter(dc_values(dc, "publisher")), None),
        "year": int(years[0]) if years else None, "language": dc_values(dc, "language"),
        "subjects": dc_values(dc, "subject"), "isbn": list(dict.fromkeys(dc_values(record, "isbn"))),
        "doi": doi, "pageCount": int(page_values[0]) if page_values and page_values[0].isdigit() else None,
        "catalogUrl": handle or f"https://library.oapen.org/handle/{provider_id}",
        "license": license_data, "licenseEvidenceUrl": license_uri or handle,
        "licenseEvidenceField": "OAPEN original bitstream rightsuri" if license_uri else "OAPEN rights metadata missing",
        "formats": formats,
        "deliveryStatus": "delivery_verification_pending" if formats else "document_resolution_pending",
        "rightsReview": "exact_license_uri_present" if license_uri else "missing_edition_license_uri",
        "importEligible": False,
        "importBlockers": ["Exact-edition license and provider terms require review", "External delivery has not been probed"],
    }


def fetch_page(token: str | None) -> tuple[list[ET.Element], str | None]:
    params = {"verb": "ListRecords", "resumptionToken": token} if token else {"verb": "ListRecords", "metadataPrefix": "xoai", "set": SET}
    url = ENDPOINT + "?" + urlencode(params)
    if urlparse(url).hostname != "library.oapen.org":
        raise ValueError("Unapproved OAPEN request host")
    error: Exception | None = None
    for attempt in range(3):
        try:
            req = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/xml"})
            with urlopen(req, timeout=45) as response:
                if urlparse(response.geturl()).hostname != "library.oapen.org":
                    raise ValueError("OAPEN catalog redirected outside the approved host")
                data = response.read(MAX_BYTES + 1)
            if len(data) > MAX_BYTES:
                raise ValueError("OAPEN OAI page exceeded 15 MB")
            return parse_page(data)
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            error = exc
            if attempt < 2:
                time.sleep(attempt + 1)
    raise RuntimeError(f"OAPEN request failed after three attempts: {error}")


def discover(limit: int, token: str | None, max_pages: int) -> dict:
    candidates, scanned, pages, next_token = [], 0, 0, token
    while len(candidates) < limit and pages < max_pages:
        if pages:
            time.sleep(1)
        records, next_token = fetch_page(next_token)
        pages += 1
        scanned += len(records)
        for record in records:
            item = normalize_record(record)
            if item:
                candidates.append(item)
                if len(candidates) >= limit:
                    break
        if not next_token:
            break
    return {
        "manifestVersion": "lycium-provider-candidates-v1", "provider": "oapen",
        "set": SET, "metadataPrefix": "xoai", "feedUrl": ENDPOINT,
        "fetchedAt": datetime.now(timezone.utc).isoformat(), "pagesRead": pages,
        "recordsScanned": scanned, "requestedCandidateCount": limit,
        "receivedCandidateCount": len(candidates), "nextResumptionToken": next_token,
        "candidates": candidates,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--resumption-token")
    parser.add_argument("--max-pages", type=int, default=5)
    args = parser.parse_args()
    if not 1 <= args.limit <= 500 or not 1 <= args.max_pages <= 20:
        parser.error("Use --limit 1..500 and --max-pages 1..20")
    result = discover(args.limit, args.resumption_token, args.max_pages)
    write_json(args.out, result)
    print(json.dumps({key: result[key] for key in ("provider", "pagesRead", "recordsScanned", "receivedCandidateCount", "nextResumptionToken")}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
