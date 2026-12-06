from __future__ import annotations

import sys
import shlex
from dataclasses import replace
from pathlib import Path
from typing import Any

from app.course_agent_staged import generate_course_with_agent_staged
from app.file_input_reader import read_generation_input_files
from app.source_extraction import dispatcher as dispatcher_module
from tests.course_generation_fixture_builders import artifactize_module_fixture, curriculum_model_fixture


def _quiz_questions() -> list[dict[str, Any]]:
    return [
        {
            "id": f"q{index}",
            "question": f"Which file-backed chemistry concept is used in this course? {index}",
            "options": ["Stoichiometry", "Typography", "Routing", "Caching"],
            "answers": [0],
        }
        for index in range(1, 11)
    ]


def test_staged_generation_produces_valid_course_from_file_artifacts(monkeypatch) -> None:
    wrapper_path = (
        Path(__file__).resolve().parents[1]
        / "external-extractors"
        / "docling-wrapper"
        / "docling_wrapper"
        / "extract.py"
    )
    monkeypatch.setattr(
        dispatcher_module,
        "SETTINGS",
        replace(
            dispatcher_module.SETTINGS,
            source_extractor_command=f"{shlex.quote(sys.executable)} {shlex.quote(str(wrapper_path))}",
            source_extractor_working_dir=wrapper_path.parents[1],
            source_extractor_local_fallback_enabled=False,
        ),
    )
    reader_result = read_generation_input_files(
        [
            {
                "filename": "stoichiometry-notes.txt",
                "mimeType": "text/plain",
                "text": (
                    "Stoichiometry uses mole ratios, limiting reagents, balanced equations, "
                    "and quantitative chemistry reasoning."
                ),
            },
            {
                "filename": "equilibrium-notes.md",
                "mimeType": "text/markdown",
                "text": (
                    "Equilibrium constants, Le Chatelier reasoning, concentration, and "
                    "reaction quotient comparisons are general chemistry concepts."
                ),
            },
            {
                "filename": "titration-lab.txt",
                "mimeType": "text/plain",
                "text": (
                    "Titration labs use concentration, calibration, indicators, endpoint "
                    "evidence, and uncertainty analysis."
                ),
            },
        ]
    )
    assert reader_result["provider"] == "lycium-docling-wrapper"
    assert reader_result["artifacts"][0]["reader"]["adapter"] == "lycium-docling-wrapper"
    captured_source_context_indexes: list[dict[str, Any]] = []

    model_fixture = curriculum_model_fixture(
        "File-backed Chemistry",
        [
            ("Stoichiometry", "Calculate a product mass from balanced reaction ratios."),
            ("Equilibrium", "Compare the reaction quotient to the equilibrium constant."),
            ("Titration", "Infer concentration from an observed endpoint."),
        ],
        category="natural-sciences-mathematics",
        department="chemistry",
        source_ids=["input-source-1", "input-source-2", "input-source-3"],
    )

    def fake_module_bundle(**kwargs: Any) -> dict[str, Any]:
        source_ids = kwargs["source_ids"]
        captured_source_context_indexes.append(kwargs["source_context_index"])
        primary_source_id = source_ids[0]
        return {
            "module": {
                "id": "module-file-backed-chemistry",
                "title": "Module 1: File-backed chemistry",
                "sourceIds": source_ids,
                "sections": [
                    {
                        "id": "file-backed-stoichiometry",
                        "title": "Stoichiometry from uploaded notes",
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": [primary_source_id],
                        "content": [
                            {
                                "type": "text",
                                "heading": "Explanation",
                                "value": (
                                    "Uploaded source files ground stoichiometry in mole ratios, "
                                    "limiting reagents, and balanced chemical equations."
                                ),
                                "sourceIds": [primary_source_id],
                            },
                            {
                                "type": "conceptCards",
                                "title": "Concepts introduced",
                                "sourceIds": [primary_source_id],
                                "concepts": [
                                    {
                                        "name": "Stoichiometry",
                                        "description": (
                                            "Quantitative chemistry reasoning that relates substances "
                                            "through balanced equation mole ratios."
                                        ),
                                        "sourceSectionId": "file-backed-stoichiometry",
                                    }
                                ],
                            },
                        ],
                    },
                    {
                        "id": "quiz-file-backed-chemistry",
                        "title": "Quiz: File-backed chemistry",
                        "pageType": "apply",
                        "sectionType": "assessment",
                        "sourceIds": [primary_source_id],
                        "content": [
                            {
                                "type": "quiz",
                                "sourceIds": [primary_source_id],
                                "questions": _quiz_questions(),
                            }
                        ],
                    },
                    {
                        "id": "summary-file-backed-chemistry",
                        "title": "Module Summary: File-backed chemistry",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "sourceIds": [primary_source_id],
                        "content": [
                            {
                                "type": "conceptCards",
                                "title": "Module concepts",
                                "sourceIds": [primary_source_id],
                                "concepts": [
                                    {
                                        "name": "Stoichiometry",
                                        "description": (
                                            "Quantitative chemistry reasoning that relates substances "
                                            "through balanced equation mole ratios."
                                        ),
                                        "sourceSectionId": "file-backed-stoichiometry",
                                    }
                                ],
                            }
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
    monkeypatch.setattr("app.course_agent_staged._model_json", model_fixture)
    def artifact_bundle(**kwargs: Any) -> dict[str, Any]:
        bundle = fake_module_bundle(**kwargs)
        bundle["module"] = artifactize_module_fixture(bundle["module"])
        return bundle

    monkeypatch.setattr("app.course_agent_staged._generate_module_bundle", artifact_bundle)

    result = generate_course_with_agent_staged(
        prompt=(
            "Create a general chemistry course about stoichiometry, mole ratios, limiting reagents, "
            "equilibrium constants, titration, concentration, calibration, and uncertainty analysis."
        ),
        api_key="test",
        provider_id="test",
        level="undergrad",
        language="English",
        source_policy="source-backed",
        desired_module_count=1,
        expected_duration_minutes=180,
        input_artifacts=reader_result["artifacts"],
        category="natural-sciences-mathematics",
        department="chemistry",
        enforce_contract=True,
    )

    course = result.course
    assert result.trace["validation"] == {"status": "passed", "errors": []}
    assert result.trace["module_planning"]["source"] == "model_plan"
    assert result.trace["source_context"]["sourceCount"] == 3
    assert len(captured_source_context_indexes) == 1
    assert set(captured_source_context_indexes[0]) == {"input-source-1", "input-source-2", "input-source-3"}
    assert course["metadata"]["inputArtifacts"][0]["filename"] == "stoichiometry-notes.txt"
    assert course["metadata"]["inputArtifacts"][0]["normalizedDocumentId"]
    assert course["metadata"]["sourceCorpusSynthesis"]["metrics"]["includedInputArtifactCount"] == 3
    first_source_record = course["sourceRecords"][0]
    assert first_source_record["id"] == "input-source-1"
    assert first_source_record["type"] == "text"
    assert first_source_record["title"] == "stoichiometry-notes.txt"
    assert first_source_record["url"].startswith("artifact://")
    assert first_source_record["filename"] == "stoichiometry-notes.txt"
    assert first_source_record["mimeType"] == "text/plain"
    assert first_source_record["sourceDocumentUrl"] == first_source_record["url"]
    assert first_source_record["sourceRef"].startswith("file:sha256:")
    assert first_source_record["normalizedDocumentId"] == first_source_record["inputArtifactId"]
    assert first_source_record["inputArtifactKind"] == "text"
    assert first_source_record["inputArtifactOrigin"] == "uploaded_file"
    assert first_source_record["citation"]["filename"] == "stoichiometry-notes.txt"
    assert first_source_record["reader"]["adapter"] == "lycium-docling-wrapper"
    assert first_source_record["extractor"]["adapter"] in {"plain-text", "text", "docling"}
    assert first_source_record["evidenceChunkCount"] >= 1
    assert "text" not in first_source_record
    assert course["modules"][0]["sections"][0]["content"][0]["sourceIds"] == ["input-source-1"]
    assessment = course["modules"][0]["sections"][1]["content"][0]["assessmentDocument"]
    assert assessment["tasks"][0]["data"]["questions"][0]["answers"] == [0]
