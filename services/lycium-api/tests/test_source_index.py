from __future__ import annotations

import json

import httpx
import pytest

from app.course_agent_harness import generate_course_with_agent
from app.course_agent_staged import generate_course_with_agent_staged
from app.course_agent_types import CourseAgentError
from app.source_corpus import compile_generation_source_corpus
from app.source_index_client import SourceIndexClient, normalize_remote_source_payload
from tests.course_generation_fixture_builders import curriculum_model_fixture

from test_source_index_low_concept_coverage_packet import (
    REMOTE_SOURCE,
    REMOTE_SNAPSHOT,
    REMOTE_CORPUS_RUN,
    REMOTE_SOURCE_PACKET,
    REMOTE_EXTERNAL_SOURCE_PACKET,
    REMOTE_IMPORT_REPORT,
    _low_concept_coverage_packet,
    _empty_external_source_packet,
)





def test_source_index_client_falls_back_to_legacy_source_packet_endpoint() -> None:
    paths: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        paths.append(request.url.path)
        if request.method == "POST" and request.url.path == "/v1/source-packets":
            return httpx.Response(404, json={"detail": "not found"})
        if request.method == "POST" and request.url.path == "/v1/index/source-packets":
            return httpx.Response(201, json=REMOTE_SOURCE_PACKET)
        if request.method == "GET" and request.url.path == "/v1/source-packets/3":
            return httpx.Response(404, json={"detail": "not found"})
        if request.method == "GET" and request.url.path == "/v1/index/source-packets/3":
            return httpx.Response(200, json=REMOTE_SOURCE_PACKET)
        return httpx.Response(404, json={"detail": "not found"})

    client = SourceIndexClient(base_url="http://source-index.test", transport=httpx.MockTransport(handler))

    packet = client.create_source_packet(
        consumer="lycium-course-generation",
        context_id="macroeconomics",
        prompt="macroeconomics principles",
        source_urls=["https://example.edu/catalog/macroeconomics"],
    )

    assert packet["contract_version"] == "source-packet-v1"
    assert packet["source_documents"][0]["snapshotId"] == "snap_remote_macroeconomics"
    assert packet["quality"]["status"] == "usable"
    assert client.get_source_packet(3)["contract_version"] == "source-packet-v1"
    assert paths == [
        "/v1/source-packets",
        "/v1/index/source-packets",
        "/v1/source-packets/3",
        "/v1/index/source-packets/3",
    ]


def test_source_index_client_uses_http_contract_for_bulk_imports() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path == "/v1/index/source-imports":
            return httpx.Response(201, json=REMOTE_IMPORT_REPORT)
        return httpx.Response(404, json={"detail": "not found"})

    client = SourceIndexClient(base_url="http://source-index.test", transport=httpx.MockTransport(handler))

    report = client.import_source_batch(
        batch_id="remote-macroeconomics",
        sources=[
            {
                "url": "https://example.edu/catalog/macroeconomics",
                "title": "Macroeconomics Principles",
                "raw_text": "Macroeconomics principles covers GDP and inflation.",
            }
        ],
    )

    assert report["contract_version"] == "source-import-batch-v1"
    assert report["snapshot_count"] == 1


def test_generation_source_corpus_accepts_source_packet_payload() -> None:
    preflight = compile_generation_source_corpus(
        prompt="macroeconomics principles",
        source_urls=[],
        source_packet=REMOTE_SOURCE_PACKET,
    )

    assert preflight.source_urls == ["https://example.edu/catalog/macroeconomics"]
    assert preflight.source_documents[0]["snapshotId"] == "snap_remote_macroeconomics"
    assert preflight.synthesis["sourcePacket"]["contractVersion"] == "source-packet-v1"
    assert preflight.synthesis["sourcePacket"]["packetId"] == "source-packet-remote-macroeconomics"
    assert preflight.synthesis["sourcePacket"]["quality"]["status"] == "usable"


def test_generation_source_corpus_accepts_standalone_source_index_packet() -> None:
    preflight = compile_generation_source_corpus(
        prompt="macroeconomics principles",
        source_urls=[],
        source_packet=REMOTE_EXTERNAL_SOURCE_PACKET,
    )

    source_packet = preflight.synthesis["sourcePacket"]
    quality = source_packet["quality"]

    assert preflight.source_urls == ["https://openstax.org/details/books/principles-macroeconomics-3e"]
    assert preflight.source_documents[0]["sourceIndexRef"]["packetId"] == "packet_remote_macroeconomics"
    assert preflight.source_documents[0]["evidenceRef"] == "src_remote_macroeconomics#metadata"
    assert "metadata evidence" in preflight.source_documents[0]["text"]
    assert source_packet["packetId"] == "packet_remote_macroeconomics"
    assert source_packet["evidenceRefs"] == ["src_remote_macroeconomics#metadata"]
    assert quality["status"] == "usable"
    assert quality["conceptCoverageRatio"] == 1.0
    assert quality["conceptCandidateCount"] == 2
    assert quality["sourceIndexQuality"]["score"] == 0.89


def test_generation_source_corpus_requests_remote_source_index_packet(monkeypatch) -> None:
    calls: list[dict[str, object]] = []

    class FakeSourceIndexClient:
        def create_source_packet(self, **kwargs):
            calls.append(kwargs)
            return REMOTE_EXTERNAL_SOURCE_PACKET

    monkeypatch.setattr("app.source_corpus.source_index_client_configured", lambda: True)
    monkeypatch.setattr("app.source_corpus.SourceIndexClient", FakeSourceIndexClient)

    preflight = compile_generation_source_corpus(
        prompt="macroeconomics principles",
        source_urls=["https://example.edu/catalog/macroeconomics"],
        fetch_sources=False,
    )

    assert calls[0]["consumer"] == "lycium-course-generation"
    assert calls[0]["source_urls"] == ["https://example.edu/catalog/macroeconomics"]
    assert preflight.synthesis["sourcePacket"]["packetId"] == "packet_remote_macroeconomics"
    assert preflight.source_documents[0]["sourceIndexRef"]["service"] == "protheus-source-index"


def test_generation_source_corpus_requests_remote_source_index_packet_without_submitted_urls(monkeypatch) -> None:
    calls: list[dict[str, object]] = []

    class FakeSourceIndexClient:
        def create_source_packet(self, **kwargs):
            calls.append(kwargs)
            return REMOTE_EXTERNAL_SOURCE_PACKET

    monkeypatch.setattr("app.source_corpus.source_index_client_configured", lambda: True)
    monkeypatch.setattr("app.source_corpus.SourceIndexClient", FakeSourceIndexClient)

    preflight = compile_generation_source_corpus(
        prompt="macroeconomics principles",
        source_urls=[],
        fetch_sources=False,
    )

    assert calls[0]["source_urls"] == []
    assert preflight.synthesis["sourcePacket"]["packetId"] == "packet_remote_macroeconomics"
    assert preflight.source_urls == ["https://openstax.org/details/books/principles-macroeconomics-3e"]


def test_generation_source_corpus_empty_remote_packet_falls_back_without_source_gate_payload(monkeypatch) -> None:
    class FakeSourceIndexClient:
        def create_source_packet(self, **_kwargs):
            return _empty_external_source_packet()

    monkeypatch.setattr("app.source_corpus.source_index_client_configured", lambda: True)
    monkeypatch.setattr("app.source_corpus.SourceIndexClient", FakeSourceIndexClient)

    preflight = compile_generation_source_corpus(
        prompt="unindexed experimental course",
        source_urls=[],
        fetch_sources=False,
    )

    assert preflight.source_urls == []
    assert preflight.source_documents == []
    assert preflight.synthesis["sourcePacket"]["status"] == "empty"
    assert preflight.synthesis["sourcePacket"]["packetId"] == "packet_empty_macroeconomics"
    assert "conceptCoverageRatio" not in preflight.synthesis["sourcePacket"]["quality"]


def test_direct_course_generation_blocks_low_concept_coverage_source_packet(client) -> None:
    packet = {
        **_low_concept_coverage_packet(),
        "source_urls": [
            "https://example.edu/catalog/macroeconomics",
            "https://example.edu/macroeconomics-data-guide",
            "https://example.edu/macroeconomics-open-text",
        ],
    }

    response = client.post(
        "/v1/courses/generate",
        json={
            "prompt": "macroeconomics principles",
            "level": "undergrad",
            "source_packet": packet,
            "category": "business-management",
            "department": "economics",
        },
    )

    assert response.status_code == 201, response.text
    snapshot = response.json()
    gap = snapshot["structure"]["metadata"]["sourceGaps"][0]

    assert snapshot["status"] == "needs_sources"
    assert gap["id"] == "concept-source-coverage"
    assert gap["coverageGate"]["gate"] == "source_packet_quality"
    assert gap["missingConceptSourceCount"] == 3
    assert "sourceResumeCoverage" in gap


def test_llm_course_generation_blocks_low_concept_coverage_packet_before_model_call() -> None:
    with pytest.raises(CourseAgentError) as exc_info:
        generate_course_with_agent(
            prompt="macroeconomics principles",
            api_key="not-used",
            provider_id="provider-should-not-be-needed",
            level="undergrad",
            language="en",
            source_policy="balanced",
            desired_module_count=3,
            expected_duration_minutes=180,
            source_packet=_low_concept_coverage_packet(),
            category="business-management",
            department="economics",
        )

    assert "Source packet concept coverage is below policy" in str(exc_info.value)
    assert exc_info.value.trace["failed_stage"] == "source_packet_quality"
    assert exc_info.value.trace["source_packet_quality_gate"]["gate"] == "source_packet_quality"


def test_staged_llm_course_generation_records_low_concept_coverage_packet_without_preflight_block(monkeypatch) -> None:
    model_fixture = curriculum_model_fixture(
        "Macroeconomics Principles",
        [
            ("GDP", "Calculate output from expenditure data."),
            ("Inflation", "Calculate annual inflation from price indices."),
            ("Real GDP", "Compare inflation-adjusted output across periods."),
        ],
        category="business-management",
        department="economics",
    )
    monkeypatch.setattr("app.course_agent_staged._model_json", model_fixture)

    def fake_module_bundle(**kwargs):
        module_outline = kwargs["module_outline"]
        source_ids = kwargs["source_ids"]
        return {
            "module": {
                "id": f"module-{kwargs['module_number']}",
                "title": module_outline["title"],
                "sourceIds": source_ids,
                "sections": [
                    {
                        "id": f"module-{kwargs['module_number']}-lesson",
                        "title": f"{module_outline['title']} lesson",
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": source_ids[:1],
                        "content": [
                            {"type": "text", "value": "Low source coverage is still carried as advisory generation evidence."},
                            {"type": "heading", "title": "Concepts introduced"},
                            {
                                "type": "conceptCard",
                                "title": "Macroeconomics",
                                "description": "A course concept generated while source coverage remains advisory.",
                                "sourceIds": source_ids[:1],
                            },
                        ],
                    }
                ],
            },
            "usage": [],
            "stages": [],
            "media_logs": [],
        }

    monkeypatch.setattr("app.course_agent_staged.get_agent_provider", lambda _provider_id: {"id": "test", "defaultModel": "test"})
    monkeypatch.setattr("app.course_agent_staged.assess_agent_model_capability", lambda _provider, _model: {"status": "ok"})
    monkeypatch.setattr("app.course_agent_staged._generate_module_bundle", fake_module_bundle)

    result = generate_course_with_agent_staged(
        prompt="macroeconomics principles",
        api_key="not-used",
        provider_id="provider-should-not-be-needed",
        level="undergrad",
        language="en",
        source_policy="balanced",
        desired_module_count=3,
        expected_duration_minutes=180,
        source_packet=_low_concept_coverage_packet(),
        category="business-management",
        department="economics",
        enforce_contract=False,
    )

    assert result.trace["source_packet_quality_gate"]["gate"] == "source_packet_quality"
    assert result.trace["source_packet_quality_gate"]["status"] == "failed"
    assert result.course["metadata"]["generationReadiness"]["ready"] is False


def test_index_source_upsert_canonicalizes_and_dedupes(client) -> None:
    first = client.post(
        "/v1/index/sources",
        json={
            "url": "https://example.edu/courses/macroeconomics?utm_source=newsletter",
            "title": "Macroeconomics Principles",
            "source_type": "catalog",
        },
    )
    assert first.status_code == 201, first.text

    second = client.post(
        "/v1/index/sources",
        json={"url": "https://example.edu/courses/macroeconomics"},
    )
    assert second.status_code == 201, second.text

    assert first.json()["id"] == second.json()["id"]
    assert second.json()["canonical_url"] == "https://example.edu/courses/macroeconomics"


def test_index_corpus_run_persists_include_exclude_decisions(client) -> None:
    response = client.post(
        "/v1/index/corpus-runs",
        json={
            "consumer": "lycium",
            "context_id": "test-macro-corpus",
            "prompt": "macroeconomics inflation",
            "fetch_sources": False,
            "source_urls": [
                "https://econ.example.edu/macroeconomics/inflation",
                "https://recipes.example.com/dinner/pasta",
            ],
        },
    )
    assert response.status_code == 201, response.text
    payload = response.json()

    assert payload["submitted_source_count"] == 2
    assert payload["included_source_count"] == 1
    assert payload["excluded_source_count"] == 1
    assert len(payload["decisions"]) == 2
    assert {decision["decision"] for decision in payload["decisions"]} == {"included", "excluded"}

    sources = client.get("/v1/index/sources")
    assert sources.status_code == 200, sources.text
    assert len(sources.json()) == 2

    fetched = client.get(f"/v1/index/corpus-runs/{payload['id']}")
    assert fetched.status_code == 200, fetched.text
    assert fetched.json()["context_id"] == "test-macro-corpus"


def test_index_bulk_import_feeds_generation_packet(client) -> None:
    import_response = client.post(
        "/v1/index/source-imports",
        json={
            "batch_id": "local-macroeconomics-import",
            "sources": [
                {
                    "url": "https://econ.example.edu/macroeconomics/inflation",
                    "title": "Inflation Tutorial",
                    "source_type": "open_courseware",
                    "license": "cc-by",
                    "raw_text": "Macroeconomics connects GDP, inflation, unemployment, monetary policy, price indexes, purchasing power, policy responses, and real income changes.",
                },
                {
                    "url": "https://recipes.example.com/dinner/pasta",
                    "title": "Pasta Dinner",
                    "raw_text": "A pasta recipe with tomato sauce, basil, and garlic.",
                },
            ],
        },
    )
    assert import_response.status_code == 201, import_response.text
    import_report = import_response.json()

    assert import_report["contract_version"] == "source-import-batch-v1"
    assert import_report["snapshot_count"] == 2

    packet_response = client.post(
        "/v1/index/source-packets",
        json={
            "consumer": "lycium-course-generation",
            "context_id": "local-macroeconomics-import-eval",
            "prompt": "macroeconomics inflation",
            "fetch_sources": False,
            "source_urls": [row["source"]["canonical_url"] for row in import_report["sources"]],
        },
    )
    assert packet_response.status_code == 201, packet_response.text
    packet = packet_response.json()

    assert packet["corpus_run"]["included_source_count"] == 1
    assert packet["corpus_run"]["excluded_source_count"] == 1
    assert len(packet["source_documents"]) == 1
    assert packet["quality"]["status"] == "usable"
    assert packet["quality"]["documentCoverageRatio"] == 1
    assert packet["quality"]["duplicateSourceCount"] == 0
    assert packet["quality"]["brokenUrlCount"] == 0
    assert packet["quality"]["sourceTypeMix"]
    assert "benchmarkUsefulnessRatio" in packet["quality"]
    assert packet["quality"]["conceptCandidateCount"] >= 1
    assert packet["quality"]["conceptCoverageRatio"] > 0
    assert packet["source_documents"][0]["snapshotId"]
    assert "inflation" in packet["source_documents"][0]["text"].lower()

    fetched_packet = client.get(f"/v1/index/source-packets/{packet['corpus_run']['id']}")
    assert fetched_packet.status_code == 200, fetched_packet.text
    assert fetched_packet.json()["contract_version"] == "source-packet-v1"
