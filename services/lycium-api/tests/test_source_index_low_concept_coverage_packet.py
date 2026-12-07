from __future__ import annotations
import json
import httpx
from app.source_index_client import SourceIndexClient, normalize_remote_source_payload


REMOTE_SOURCE = {
    "id": 7,
    "public_id": "src_remote_macroeconomics",
    "canonical_url": "https://example.edu/catalog/macroeconomics",
    "normalized_domain": "example.edu",
    "submitted_urls": ["https://example.edu/catalog/macroeconomics"],
    "title": "Macroeconomics Principles",
    "source_type": "catalog",
    "license": "cc-by",
    "is_free": True,
    "trust_baseline": 0.82,
    "link_health": "healthy",
    "created_at": "2026-05-30T00:00:00Z",
    "updated_at": "2026-05-30T00:00:00Z",
}

REMOTE_SNAPSHOT = {
    "id": 11,
    "public_id": "snap_remote_macroeconomics",
    "source_id": 7,
    "fetched_at": "2026-05-30T00:01:00Z",
    "status": "provided",
    "content_hash": "abc123",
    "content_type": "text/html",
    "title": "Macroeconomics Principles",
    "text_digest": "Inflation and GDP",
    "extracted_text": "Macroeconomics principles covers GDP, inflation, unemployment, aggregate demand, and monetary policy.",
    "raw_storage_ref": None,
    "snapshot_metadata": {},
}

REMOTE_CORPUS_RUN = {
    "id": 3,
    "public_id": "corpus_remote_macroeconomics",
    "consumer": "lycium",
    "context_id": "macroeconomics",
    "prompt": "macroeconomics principles",
    "submitted_source_count": 2,
    "included_source_count": 1,
    "excluded_source_count": 1,
    "fetch_sources": True,
    "created_at": "2026-05-30T00:02:00Z",
    "decisions": [
        {
            "id": 21,
            "source_id": 7,
            "source_url": "https://example.edu/catalog/macroeconomics",
            "decision": "included",
            "relevance_score": 0.9,
            "matched_terms": ["macroeconomics", "inflation"],
            "rationale": "Matches the course prompt.",
            "failure_reason": None,
        },
        {
            "id": 22,
            "source_id": 8,
            "source_url": "https://example.com/pasta",
            "decision": "excluded",
            "relevance_score": 0.0,
            "matched_terms": [],
            "rationale": "Does not match the course prompt.",
            "failure_reason": None,
        },
    ],
}

REMOTE_SOURCE_PACKET = {
    "contract_version": "source-packet-v1",
    "packet_id": "source-packet-remote-macroeconomics",
    "generated_at": "2026-05-30T00:00:00Z",
    "producer": {
        "service": "source-index",
        "version": "source-packet-v1",
        "schema_id": "https://protheuslabs.github.io/Lycium/schemas/lycium-source-packet.schema.json",
    },
    "consumer": "lycium-course-generation",
    "context_id": "macroeconomics",
    "prompt": "macroeconomics principles",
    "source_urls": ["https://example.edu/catalog/macroeconomics"],
    "corpus_run": REMOTE_CORPUS_RUN,
    "sources": [
        {
            "source": REMOTE_SOURCE,
            "decision": REMOTE_CORPUS_RUN["decisions"][0],
            "snapshots": [REMOTE_SNAPSHOT],
            "evidence_refs": ["src_remote_macroeconomics", "snap_remote_macroeconomics"],
            "source_document": {
                "url": "https://example.edu/catalog/macroeconomics",
                "contentType": "text/html",
                "text": "Macroeconomics principles covers GDP, inflation, unemployment, aggregate demand, and monetary policy.",
                "sourceId": "src_remote_macroeconomics",
                "snapshotId": "snap_remote_macroeconomics",
                "sourceIndexRef": {
                    "service": "source-index",
                    "sourcePublicId": "src_remote_macroeconomics",
                    "snapshotPublicId": "snap_remote_macroeconomics",
                    "sourceRemoteId": 7,
                    "snapshotRemoteId": 11,
                },
            },
        }
    ],
    "source_documents": [
        {
            "url": "https://example.edu/catalog/macroeconomics",
            "contentType": "text/html",
            "text": "Macroeconomics principles covers GDP, inflation, unemployment, aggregate demand, and monetary policy.",
            "sourceId": "src_remote_macroeconomics",
            "snapshotId": "snap_remote_macroeconomics",
            "sourceIndexRef": {
                "service": "source-index",
                "sourcePublicId": "src_remote_macroeconomics",
                "snapshotPublicId": "snap_remote_macroeconomics",
                "sourceRemoteId": 7,
                "snapshotRemoteId": 11,
            },
        }
    ],
    "synthesis": {"workflowGate": "source_corpus_preflight"},
    "warnings": [],
    "quality": {
        "status": "usable",
        "includedSourceCount": 1,
        "sourceDocumentCount": 1,
        "snapshotCoverageRatio": 1,
        "documentCoverageRatio": 1,
        "evidenceCoverageRatio": 1,
        "warningCount": 0,
    },
}

REMOTE_EXTERNAL_SOURCE_PACKET = {
    "contract_version": "source-packet-v1",
    "packet_id": "packet_remote_macroeconomics",
    "generated_at": "2026-05-30T00:00:00Z",
    "producer": {
        "service": "protheus-source-index",
        "version": "0.1.0",
        "environment": "test",
        "schema_id": "https://protheuslabs.dev/source-index/schemas/source-packet-v1.schema.json",
    },
    "consumer": "lycium-course-generation",
    "context_id": "macroeconomics",
    "target": {
        "target_id": "course:macroeconomics-principles",
        "target_type": "course",
        "title": "Principles of Macroeconomics",
        "description": "Introductory undergraduate macroeconomics.",
        "concepts": ["GDP", "inflation"],
        "requirements": ["support course template generation"],
        "metadata": {},
    },
    "evidence": [
        {
            "evidence_id": "ev_remote_macroeconomics",
            "evidence_ref": "src_remote_macroeconomics#metadata",
            "source_public_id": "src_remote_macroeconomics",
            "snapshot_public_id": "snap_remote_macroeconomics",
            "chunk_public_id": "chunk_remote_macroeconomics",
            "locator": {
                "locator_type": "url",
                "value": "https://openstax.org/details/books/principles-macroeconomics-3e",
                "canonical": True,
                "label": "OpenStax Principles of Macroeconomics 3e",
            },
            "heading": "National output and inflation",
            "concepts": ["GDP", "inflation"],
            "citation": {
                "title": "Principles of Macroeconomics 3e",
                "url": "https://openstax.org/details/books/principles-macroeconomics-3e",
                "authors": ["David Shapiro"],
                "publisher": "OpenStax",
                "published_at": "2022",
                "accessed_at": "2026-05-30T00:00:00Z",
            },
            "relevance": {
                "score": 0.91,
                "matched_terms": ["macroeconomics", "inflation"],
                "matched_concepts": ["GDP", "inflation"],
                "reason": "Candidate matched target concepts and passed static export gates.",
            },
            "compliance": {
                "level": "metadata_only",
                "allowed_operations": ["metadata", "citation", "internal_index"],
                "packet_text_allowed": False,
                "warnings": ["Packet text is withheld; this static export includes metadata and citation only."],
            },
        }
    ],
    "sources": [
        {
            "source_public_id": "src_remote_macroeconomics",
            "locators": [
                {
                    "locator_type": "url",
                    "value": "https://openstax.org/details/books/principles-macroeconomics-3e",
                    "canonical": True,
                    "label": "OpenStax Principles of Macroeconomics 3e",
                }
            ],
            "source_type": "open_textbook",
            "lifecycle_state": "usable",
            "license": "CC BY-NC-SA 4.0",
            "data_classification": "public",
            "compliance_level": "metadata_only",
            "title": "Principles of Macroeconomics 3e",
            "provider": "OpenStax",
            "domain": "openstax.org",
            "source_roles": ["open_textbook", "curriculum_benchmark", "lesson_evidence"],
            "tags": ["economics", "macroeconomics"],
            "concepts": ["GDP", "inflation", "unemployment"],
        }
    ],
    "coverage": {
        "requested_concepts": ["GDP", "inflation"],
        "covered_concepts": ["GDP", "inflation"],
        "uncovered_concepts": [],
        "coverage_score": 1.0,
    },
    "quality": {
        "status": "usable",
        "score": 0.89,
        "warnings": ["Some included sources are metadata-only until source-text use is reviewed."],
        "included_source_count": 1,
        "included_evidence_count": 1,
        "average_relevance_score": 0.91,
    },
    "trace": {
        "retrieval_strategy": "static-corpus-export-v1",
        "candidate_count": 1,
        "included_count": 1,
        "excluded_count": 0,
        "decisions": [],
        "thresholds": {"minimum_candidate_score": 0.15},
    },
}

REMOTE_IMPORT_REPORT = {
    "contract_version": "source-import-batch-v1",
    "batch_id": "remote-macroeconomics",
    "submitted_count": 1,
    "imported_count": 1,
    "snapshot_count": 1,
    "sources": [
        {
            "original_index": 1,
            "source": REMOTE_SOURCE,
            "snapshot": REMOTE_SNAPSHOT,
            "created_snapshot": True,
            "warnings": [],
        }
    ],
    "warnings": [],
}


def _low_concept_coverage_packet() -> dict:
    return {
        **REMOTE_SOURCE_PACKET,
        "quality": {
            **REMOTE_SOURCE_PACKET["quality"],
            "conceptCandidateCount": 4,
            "coveredConceptCandidateCount": 1,
            "conceptCoverageRatio": 0.25,
            "uncoveredConceptCandidates": ["inflation", "monetary policy", "aggregate demand"],
        },
    }


def _empty_external_source_packet() -> dict:
    return {
        **REMOTE_EXTERNAL_SOURCE_PACKET,
        "packet_id": "packet_empty_macroeconomics",
        "evidence": [],
        "sources": [],
        "coverage": {
            "requested_concepts": ["GDP", "inflation"],
            "covered_concepts": [],
            "uncovered_concepts": ["GDP", "inflation"],
            "coverage_score": 0.0,
        },
        "quality": {
            "status": "empty",
            "score": 0.0,
            "warnings": ["No static corpus sources matched the packet request."],
            "included_source_count": 0,
            "included_evidence_count": 0,
            "average_relevance_score": 0.0,
        },
    }


def test_source_index_client_uses_http_contract_for_sources_and_snapshots() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path == "/v1/index/sources":
            return httpx.Response(201, json=REMOTE_SOURCE)
        if request.method == "GET" and request.url.path == "/v1/index/sources":
            assert request.url.params["query"] == "macroeconomics"
            return httpx.Response(200, json=[REMOTE_SOURCE])
        if request.method == "GET" and request.url.path == "/v1/index/sources/7/snapshots":
            assert request.url.params["limit"] == "10"
            return httpx.Response(200, json=[REMOTE_SNAPSHOT])
        return httpx.Response(404, json={"detail": "not found"})

    client = SourceIndexClient(base_url="http://source-index.test", transport=httpx.MockTransport(handler))

    created = client.create_source(url="https://example.edu/catalog/macroeconomics", title="Macroeconomics Principles")
    listed = client.list_sources(query="macroeconomics")
    snapshots = client.list_source_snapshots(7, limit=10)
    normalized = normalize_remote_source_payload(created)

    assert created["public_id"] == "src_remote_macroeconomics"
    assert listed == [REMOTE_SOURCE]
    assert snapshots == [REMOTE_SNAPSHOT]
    assert normalized["archive_links"] == []
    assert normalized["last_verified_at"] == REMOTE_SOURCE["updated_at"]


def test_source_index_client_uses_http_contract_for_corpus_runs() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path == "/v1/index/corpus-runs":
            return httpx.Response(201, json=REMOTE_CORPUS_RUN)
        if request.method == "GET" and request.url.path == "/v1/index/corpus-runs/3":
            return httpx.Response(200, json=REMOTE_CORPUS_RUN)
        return httpx.Response(404, json={"detail": "not found"})

    client = SourceIndexClient(base_url="http://source-index.test", transport=httpx.MockTransport(handler))

    created = client.create_corpus_run(
        consumer="lycium",
        context_id="macroeconomics",
        prompt="macroeconomics principles",
        source_urls=["https://example.edu/catalog/macroeconomics", "https://example.com/pasta"],
    )
    fetched = client.get_corpus_run(3)

    assert created["public_id"] == "corpus_remote_macroeconomics"
    assert fetched["included_source_count"] == 1
    assert fetched["decisions"][0]["decision"] == "included"


def test_source_index_client_uses_standalone_http_contract_for_source_packets() -> None:
    requests: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path == "/v1/index/source-packets":
            return httpx.Response(500, json={"detail": "legacy endpoint should not be used"})
        if request.method == "POST" and request.url.path == "/v1/source-packets":
            requests.append(json.loads(request.content))
            return httpx.Response(200, json=REMOTE_EXTERNAL_SOURCE_PACKET)
        return httpx.Response(404, json={"detail": "not found"})

    client = SourceIndexClient(base_url="http://source-index.test", transport=httpx.MockTransport(handler))

    packet = client.create_source_packet(
        consumer="lycium-course-generation",
        context_id="macroeconomics",
        prompt="macroeconomics principles",
        source_urls=["https://example.edu/catalog/macroeconomics"],
        source_documents=[
            {
                "url": "https://example.edu/catalog/macroeconomics",
                "contentType": "text/html",
                "text": "Macroeconomics principles covers GDP and inflation.",
            }
        ],
    )

    request_payload = requests[0]
    assert packet["packet_id"] == "packet_remote_macroeconomics"
    assert request_payload["target"]["target_type"] == "course"
    assert request_payload["target"]["metadata"]["submitted_source_urls"] == ["https://example.edu/catalog/macroeconomics"]
    assert "macroeconomics" in {concept.lower() for concept in request_payload["target"]["concepts"]}
