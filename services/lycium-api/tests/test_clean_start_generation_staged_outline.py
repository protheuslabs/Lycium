from __future__ import annotations

import json
from typing import Any

from app.course_agent_assembly import _module_lesson_outlines
from app.course_build_task_resume import apply_course_build_resume_inputs
from app.course_agent_staged import (
    _course_build_outline_plan_from_resume_course,
    _course_build_outline_plan_from_source_packet,
    _outline_planning_source,
    _source_packet_for_outline,
    generate_course_with_agent_staged,
)
from app.file_input_reader import read_generation_input_files
from app.source_corpus import SourceCorpusPreflight, compile_generation_source_corpus
from tests.course_generation_fixture_builders import artifactize_module_fixture, curriculum_model_fixture

from test_clean_start_generation_staged_outline_content_blocks import (
    EDITOR_NATIVE_BLOCK_TYPES,
    _content_blocks,
)





def test_staged_agent_generates_with_zero_sources(monkeypatch) -> None:
    valid_plan_call = curriculum_model_fixture(
        "Introductory Macroeconomics",
        [
            ("GDP foundations", "Calculate gross domestic product from expenditure data."),
            ("Price indices", "Calculate the change in a price index."),
            ("Real output", "Deflate nominal GDP using a price index."),
        ],
        category="business-management",
        department="economics",
    )
    outline_calls = 0
    section_plan_calls = 0
    curriculum_context = {"course_role": "First economics course"}

    def fake_plan_call(**kwargs: Any) -> tuple[dict, dict]:
        nonlocal outline_calls, section_plan_calls
        payload, response = valid_plan_call(**kwargs)
        request = json.loads(kwargs["messages"][1]["content"])
        if kwargs["stage"] == "course_template_generation":
            assert request["expected_duration_minutes"] is None
            assert request["credits"] == 3
            assert request["curriculum_context"] == curriculum_context
            assert "desired_module_count" not in request
        if kwargs["stage"] == "course_plan":
            outline_calls += 1
            assert request["scope"]["workload"]["totalMinutes"] == 8100
            assert all("lesson_count" not in topic for topic in request["required_topics"])
            if outline_calls == 1:
                payload["modules"][0]["assignedCoverageItemIds"] = ["made-up-id"]
            else:
                assert "made-up-id" in kwargs["messages"][-1]["content"]
        if kwargs["stage"] == "course_section_plan":
            section_plan_calls += 1
            if section_plan_calls == 1:
                payload["modules"][0]["sections"].pop()
            else:
                assert "Missing required section coverage" in kwargs["messages"][-1]["content"]
        return payload, response

    def fake_module_bundle(**kwargs: Any) -> dict[str, Any]:
        module_outline = kwargs["module_outline"]
        return {
            "module": {
                "id": "module-1",
                "title": module_outline["title"],
                "sections": [
                    {
                        "id": "section-1",
                        "title": "GDP foundations",
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": [],
                        "content": [
                            {"type": "text", "value": "Gross domestic product measures the market value of final goods and services produced within an economy during a period."},
                            {"type": "heading", "title": "Concepts introduced"},
                            {
                                "type": "conceptCard",
                                "title": "GDP",
                                "description": "GDP is a production measure, so it excludes most intermediate goods and nonmarket work.",
                                "items": ["Final goods and services", "Produced within a country", "Measured over time"],
                            },
                        ],
                    },
                    {
                        "id": "section-quiz",
                        "title": "Quiz: GDP",
                        "pageType": "apply",
                        "sectionType": "assessment",
                        "content": [
                            {
                                "type": "quiz",
                                "questions": [
                                    {
                                        "id": f"q{index}",
                                        "question": f"Which choice best applies GDP measurement rule {index}?",
                                        "options": [
                                            "Count only final production during the period.",
                                            "Count every intermediate sale separately.",
                                            "Count only financial asset trades.",
                                            "Ignore market production.",
                                        ],
                                        "answers": [0],
                                        "conceptIds": ["GDP"],
                                    }
                                    for index in range(1, 11)
                                ],
                            }
                        ],
                    },
                    {
                        "id": "section-summary",
                        "title": "Module 1 Concept Review",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "sourceIds": [],
                        "content": [
                            {"type": "heading", "title": "Module concepts"},
                            {
                                "type": "conceptCard",
                                "title": "GDP",
                                "description": "GDP summarizes final production, not every valuable activity.",
                                "sourceSectionId": "section-1",
                            },
                        ],
                    },
                ],
            },
            "usage": [],
            "stages": [{"stage": "module_1", "status": "passed"}],
            "media_logs": [],
        }

    monkeypatch.setattr("app.course_agent_staged.get_agent_provider", lambda _provider_id: {"id": "test", "defaultModel": "test"})
    monkeypatch.setattr("app.course_agent_staged.assess_agent_model_capability", lambda _provider, _model: {"status": "ok"})
    monkeypatch.setattr("app.course_agent_staged._model_json", fake_plan_call)
    def artifact_bundle(**kwargs: Any) -> dict[str, Any]:
        bundle = fake_module_bundle(**kwargs)
        bundle["module"] = artifactize_module_fixture(bundle["module"])
        return bundle

    monkeypatch.setattr("app.course_agent_staged._generate_module_bundle", artifact_bundle)

    result = generate_course_with_agent_staged(
        prompt="Create an introductory macroeconomics course",
        api_key="test",
        provider_id="test",
        level="undergrad",
        language="English",
        source_policy="balanced",
        desired_module_count=4,
        credits=3,
        credit_system="U.S. semester credits",
        curriculum_context=curriculum_context,
        source_urls=[],
        category="business-management",
        department="economics",
    )

    assert outline_calls == 2
    assert section_plan_calls == 2
    assert result.trace["stages"][0]["status"] == "invalid_output"
    assert result.trace["stages"][1] == {"stage": "course_plan", "status": "passed"}
    assert result.trace["stages"][3] == {"stage": "course_section_plan", "status": "passed"}
    module_report = next(
        stage for stage in result.trace["stage_workflows"] if stage["stage"] == "course_module_outline_generation"
    )
    assert module_report["metrics"]["moduleCount"] == 1
    assert module_report["status"] == "passed"
    assert result.trace["generation_readiness"]["status"] == "needs_sources"
    assert result.trace["generation_readiness"]["ready"] is False
    assert result.course["sourceRecords"] == []
    assert result.course["status"] == "needs_sources"
    assert result.course["metadata"]["status"] == "needs_sources"
    assert result.course["metadata"]["courseTemplate"]["title"] == "Introductory Macroeconomics"
    assert result.course["metadata"]["courseTemplate"]["scope"]["evidenceMode"] == "prompt_inferred"
    workload = result.course["metadata"]["courseTemplate"]["scope"]["workload"]
    assert workload["credits"] == 3
    assert workload["creditOrigin"] == "requested"
    assert workload["durationOrigin"] == "estimated"
    assert result.course["modules"][0]["sections"][0]["content"]


def test_staged_agent_can_build_outline_packet_from_compiled_source_corpus() -> None:
    source_corpus = SourceCorpusPreflight(
        synthesis={
            "sourcePacket": {
                "contractVersion": "source-packet-v1",
                "contextId": "packet-1",
                "quality": {"status": "usable", "conceptCoverageRatio": 1},
            }
        },
        source_urls=["https://example.edu/open-chemistry"],
        source_documents=[
            {
                "url": "https://example.edu/open-chemistry",
                "text": "Stoichiometry, mole ratios, atomic structure, and periodic trends.",
            }
        ],
    )

    packet = _source_packet_for_outline(source_packet=None, source_corpus=source_corpus)
    plan = _course_build_outline_plan_from_source_packet(
        prompt="Create Chemistry 105",
        source_packet=packet,
        desired_module_count=2,
    )

    assert packet is not None
    assert packet["context_id"] == "packet-1"
    assert packet["source_documents"] == source_corpus.source_documents
    assert plan is not None
    assert plan["planningSource"] == "source_packet_outline"
    assert len(plan["modules"]) == 2


def test_generation_source_corpus_accepts_file_derived_input_artifacts() -> None:
    source_corpus = compile_generation_source_corpus(
        prompt="Create Chemistry 105 covering stoichiometry and mole ratios",
        source_urls=[],
        fetch_sources=False,
        input_artifacts=[
            {
                "id": "chem-notes",
                "kind": "pdf",
                "filename": "chemistry-105-notes.pdf",
                "mimeType": "application/pdf",
                "extractedText": "Stoichiometry, mole ratios, atomic structure, and periodic trends.",
            }
        ],
    )
    packet = _source_packet_for_outline(source_packet=None, source_corpus=source_corpus)
    plan = _course_build_outline_plan_from_source_packet(
        prompt="Create Chemistry 105",
        source_packet=packet,
        desired_module_count=2,
    )

    assert source_corpus.source_urls == ["artifact://chem-notes"]
    assert source_corpus.source_documents[0]["inputArtifactId"] == "chem-notes"
    assert source_corpus.synthesis["inputArtifacts"][0]["filename"] == "chemistry-105-notes.pdf"
    assert source_corpus.synthesis["metrics"]["usableInputArtifactCount"] == 1
    assert source_corpus.synthesis["metrics"]["includedInputArtifactCount"] == 1
    assert plan is not None
    assert plan["modules"][0]["sourceIds"] == ["input-source-1"]


def test_source_corpus_outline_plans_file_and_web_documents_the_same(monkeypatch) -> None:
    monkeypatch.setattr("app.source_corpus.source_index_client_configured", lambda: False)
    prompt = (
        "Create a machine learning systems course covering data pipelines, model training, "
        "evaluation, deployment monitoring, feature stores, and production inference."
    )
    evidence = (
        "Data pipelines, model training, evaluation, deployment monitoring, feature stores, "
        "and production inference are core machine learning systems concepts."
    )

    web_corpus = compile_generation_source_corpus(
        prompt=prompt,
        source_urls=["https://example.edu/source"],
        fetch_sources=False,
        source_documents=[
            {
                "url": "https://example.edu/source",
                "title": "Machine Learning Systems",
                "text": evidence,
                "fetchStatus": "fetched",
            }
        ],
    )
    file_corpus = compile_generation_source_corpus(
        prompt=prompt,
        source_urls=[],
        fetch_sources=False,
        input_artifacts=[
            {
                "id": "ml-systems",
                "kind": "pdf",
                "filename": "machine-learning-systems.pdf",
                "title": "Machine Learning Systems",
                "mimeType": "application/pdf",
                "extractedText": evidence,
            }
        ],
    )

    web_plan = _source_corpus_outline_plan(prompt=prompt, source_corpus=web_corpus)
    file_plan = _source_corpus_outline_plan(prompt=prompt, source_corpus=file_corpus)

    assert _outline_planning_source(None, web_corpus) == "source_corpus_outline"
    assert _outline_planning_source(None, file_corpus) == "source_corpus_outline"
    assert web_plan["planningSource"] == "source_corpus_outline"
    assert file_plan["planningSource"] == "source_corpus_outline"
    assert web_corpus.synthesis["metrics"]["includedSourceCount"] == 1
    assert file_corpus.synthesis["metrics"]["includedSourceCount"] == 1
    assert file_corpus.synthesis["metrics"]["includedInputArtifactCount"] == 1
    assert [module["title"] for module in web_plan["modules"]] == [module["title"] for module in file_plan["modules"]]
    assert [module["concept_keywords"] for module in web_plan["modules"]] == [
        module["concept_keywords"] for module in file_plan["modules"]
    ]
    assert all(module["sourceIds"] == ["input-source-1"] for module in web_plan["modules"])
    assert all(module["sourceIds"] == ["input-source-1"] for module in file_plan["modules"])


def _source_corpus_outline_plan(*, prompt: str, source_corpus: SourceCorpusPreflight) -> dict[str, Any]:
    packet = _source_packet_for_outline(source_packet=None, source_corpus=source_corpus)
    plan = _course_build_outline_plan_from_source_packet(
        prompt=prompt,
        source_packet=packet,
        desired_module_count=3,
    )
    assert plan is not None
    if plan.get("planningSource") == "source_packet_outline":
        plan["planningSource"] = _outline_planning_source(None, source_corpus)
    return plan


def test_file_reader_primitive_returns_generation_input_artifacts() -> None:
    result = read_generation_input_files(
        [
            {
                "filename": "chemistry-notes.md",
                "mimeType": "text/markdown",
                "content": "Stoichiometry uses mole ratios to connect balanced reactions to quantities.",
            }
        ]
    )
    artifact = result["artifacts"][0]

    assert result["contractVersion"] == "lycium-file-reader-v1"
    assert result["replaceableBy"] == "external-source-extractor"
    assert result["extractedArtifactCount"] == 1
    assert artifact["kind"] == "markdown"
    assert artifact["extractionStatus"] == "extracted"
    assert artifact["normalizedDocument"]["contractVersion"] == "normalized-document-v1"
    assert artifact["sourceDocumentUrl"].startswith("artifact://")
    assert "Stoichiometry" in artifact["extractedText"]
