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


def test_pdfjs_extraction_uses_reader_text_layer_and_reports_its_provenance(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    set_fake_reader(monkeypatch, ["pypdf text with a replacement character �", "second page"])
    monkeypatch.setattr(indexer, "_extract_pdfjs_pages", lambda _path: [
        {"text": "Faithful first-page text extracted by the PDF.js reader layer.", "textItemCount": 1, "imageObjectCount": 0, "operatorCount": 2},
        {"text": "Faithful second-page text extracted by the PDF.js reader layer.", "textItemCount": 1, "imageObjectCount": 0, "operatorCount": 2},
    ])
    result = build_pdf_index(pdf, **index_options(pdf, expected_page_count=2, extractor="pdfjs"))
    assert result["qualityReport"]["extractor"] == "pdfjs+library-ingest-text-cleanup"
    assert result["passages"][0]["text"] == "Faithful first-page text extracted by the PDF.js reader layer."
    assert result["passages"][1]["text"] == "Faithful second-page text extracted by the PDF.js reader layer."


def test_pdfjs_extractor_runs_against_the_reader_pdf_fixture():
    pdf = Path(__file__).parent / "fixtures" / "library-reader-fixture.pdf"
    pages = indexer._extract_pdfjs_pages(pdf)
    assert len(pages) == 2
    assert all(isinstance(page["text"], str) for page in pages)
    assert all(page["operatorCount"] >= 0 for page in pages)


def test_pdfjs_page_count_must_match_source_document(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    set_fake_reader(monkeypatch, ["A sufficiently long first page for extraction.", "A sufficiently long second page for extraction."])
    monkeypatch.setattr(indexer, "_extract_pdfjs_pages", lambda _path: ["Only one extracted page."])
    with pytest.raises(ValueError, match="PDF.js page count mismatch"):
        build_pdf_index(pdf, **index_options(pdf, expected_page_count=2, extractor="pdfjs"))


def test_pdfjs_quality_report_classifies_blank_and_image_only_pages(tmp_path: Path, monkeypatch):
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(b"stable-pdf-bytes")
    set_fake_reader(monkeypatch, ["", "", "Short label", "A substantive paragraph with enough words for the page index."])
    monkeypatch.setattr(indexer, "_extract_pdfjs_pages", lambda _path: [
        {"text": "", "textItemCount": 0, "imageObjectCount": 0, "operatorCount": 0},
        {"text": "", "textItemCount": 0, "imageObjectCount": 1, "operatorCount": 12},
        {"text": "Short label", "textItemCount": 1, "imageObjectCount": 0, "operatorCount": 2},
        {"text": "A substantive paragraph with enough words for the page index.", "textItemCount": 1, "imageObjectCount": 0, "operatorCount": 2},
    ])
    result = build_pdf_index(pdf, **index_options(pdf, expected_page_count=4, extractor="pdfjs", minimum_page_coverage=0.2))
    assert result["qualityReport"]["skippedPageDetails"] == [
        {"page": 1, "reason": "blank-page", "textCharacters": 0, "imageObjectCount": 0},
        {"page": 2, "reason": "image-only-page", "textCharacters": 0, "imageObjectCount": 1},
        {"page": 3, "reason": "low-text-page", "textCharacters": 11, "imageObjectCount": 0},
    ]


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
