from __future__ import annotations

import hashlib
from pathlib import Path
from types import SimpleNamespace

import pytest

import build_pdf_search_index as indexer
from build_pdf_search_index import build_pdf_index


class FakePage:
    def __init__(self, text: str):
        self.text = text

    def extract_text(self) -> str:
        return self.text


class FakeReader:
    def __init__(self, pages: list[str], outline=None):
        self.pages = [FakePage(text) for text in pages]
        self.outline = outline or []

    def get_destination_page_number(self, destination) -> int:
        page = destination["page"] if isinstance(destination, dict) else destination.page
        return page - 1


def set_fake_reader(monkeypatch, pages: list[str]) -> None:
    monkeypatch.setattr(indexer, "PdfReader", lambda *_args, **_kwargs: FakeReader(pages))


def test_index_requires_exact_pdf_fingerprint(tmp_path: Path):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    with pytest.raises(ValueError, match="SHA-256 mismatch"):
        build_pdf_index(pdf, **index_options(pdf, expected_sha256="0" * 64))


def test_index_keeps_page_provenance_and_license_on_nodes_and_passages(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    set_fake_reader(monkeypatch, ["Front cover text that should be excluded.", "A sufficiently long paragraph for a search index test."])
    result = build_pdf_index(pdf, **index_options(pdf, expected_page_count=2, excluded_pages={1}))
    assert result["qualityReport"]["status"] == "review-required"
    assert result["qualityReport"]["indexedPageCount"] == 1
    assert result["passages"][0]["sourcePage"] == 2
    assert result["passages"][0]["license"]["identifier"] == "CC0-1.0"
    assert result["content"][0]["blocks"][0]["sourcePage"] == 2


def test_index_fails_when_pdf_has_insufficient_extracted_text(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    set_fake_reader(monkeypatch, ["", "One short page."])
    with pytest.raises(ValueError, match="no usable page text"):
        build_pdf_index(pdf, **index_options(pdf, minimum_page_coverage=0.7))


def test_front_matter_does_not_corrupt_outline_assignment(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    reader = FakeReader(
        ["", "Preface text before the chapter outline begins.", "Chapter text follows the outline destination."],
        outline=[SimpleNamespace(page=3, title="Chapter One")],
    )
    monkeypatch.setattr(indexer, "PdfReader", lambda *_args, **_kwargs: reader)
    result = build_pdf_index(pdf, **index_options(pdf, expected_page_count=3, excluded_pages={1}))
    assert result["passages"][0]["contentNodeId"].endswith("front-matter")
    assert result["passages"][1]["contentNodeId"].endswith("outline-001")
    assert result["sourceDocument"]["title"] == "Sample PDF"


def index_options(pdf: Path, **overrides):
    options = {
        "publication_id": "sample-publication",
        "edition_id": "sample-edition",
        "title": "Sample PDF",
        "source_url": "https://example.org/sample.pdf",
        "attribution": "Sample attribution",
        "license_data": {"name": "CC0", "identifier": "CC0-1.0", "url": "https://creativecommons.org/publicdomain/zero/1.0/"},
        "expected_sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
    }
    options.update(overrides)
    return options
