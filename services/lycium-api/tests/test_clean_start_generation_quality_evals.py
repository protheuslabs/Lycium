from __future__ import annotations

from typing import Any

from app.course_agent_assembly import _coerce_generated_section, _module_lesson_outlines
from app.course_agent_response import extract_message_content
from app.course_agent_types import CourseAgentError
from app.course_build_tasks import (
    transition_course_build_task_from_outline,
    transition_course_build_task_from_quality_report,
)
from app.course_build_task_resume import apply_course_build_resume_inputs
from app.course_agent_staged import (
    _course_build_outline_plan_from_resume_course,
    _course_build_outline_plan_from_source_packet,
    _outline_planning_source,
    _source_packet_for_outline,
    generate_course_with_agent_staged,
)
from app.course_agent_staged_support import _with_generation_outline_metadata
from app.course_agent_source_context import build_source_context_index, compact_source_context_for_stage
from app.file_input_reader import read_generation_input_files
from app.course_outline_from_source_packet import build_outline_from_source_packet
from app.course_source_gaps import _attach_source_index_suggestions
from app.course_quality_evals import _eval_instructional_substance, _eval_vertical_understanding, run_course_quality_evals
from app.source_packet_quality_gate import source_packet_quality_gate
from app.source_corpus import SourceCorpusPreflight, compile_generation_source_corpus
from tests.course_generation_fixture_builders import (
    source_backed_course_from_scenario,
    under_sourced_course_draft_from_scenario,
)

from test_clean_start_generation_quality_evals_content_blocks import (
    EDITOR_NATIVE_BLOCK_TYPES,
    _content_blocks,
)





def test_course_quality_evals_require_outline_source_ids_to_be_declared() -> None:
    course = {
        "title": "Outline Source Integrity Course",
        "sourceRecords": [{"id": "input-source-1", "title": "Open notes", "url": "https://example.edu"}],
        "sourceIds": ["input-source-1"],
        "metadata": {
            "generationPlan": {"planningSource": "source_packet_outline"},
            "sourceCorpusSynthesis": {"sourcePacket": {"quality": {"status": "usable", "conceptCoverageRatio": 1}}},
            "courseBuildOutline": {
                "contractVersion": "course-outline-from-source-packet-v1",
                "modules": [
                    {
                        "title": "Module 1",
                        "sourceIds": ["input-source-2"],
                        "sections": [{"title": "Stoichiometry", "sourceIds": ["input-source-2"]}],
                    }
                ],
            },
        },
        "modules": [
            {
                "id": "module-1",
                "title": "Module 1",
                "sections": [
                    {
                        "id": "section-1",
                        "title": "Stoichiometry",
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": ["input-source-1"],
                        "metadata": {"generationOutline": {"plannedConceptKeywords": ["stoichiometry"]}},
                        "content": [{"type": "text", "value": "Stoichiometry connects reactions to quantities."}],
                    },
                    {
                        "id": "summary-1",
                        "title": "Module 1 Concept Review",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "sourceIds": ["input-source-1"],
                        "content": [{"type": "heading", "title": "Module concepts"}],
                    },
                ],
            }
        ],
    }

    failed = run_course_quality_evals(course)
    failed_outline = next(dimension for dimension in failed["dimensions"] if dimension["key"] == "generation_outline_coverage")
    course["sourceRecords"].append({"id": "input-source-2", "title": "More notes", "url": "https://example.edu/more"})
    passed = run_course_quality_evals(course)
    passed_outline = next(dimension for dimension in passed["dimensions"] if dimension["key"] == "generation_outline_coverage")

    assert failed_outline["status"] == "failed"
    assert failed_outline["metrics"]["missingOutlineSourceIdCount"] == 1
    assert "input-source-2" in failed_outline["findings"][0]["message"]
    assert passed_outline["metrics"]["missingOutlineSourceIdCount"] == 0


def test_course_quality_evals_require_sections_to_keep_planned_source_ids() -> None:
    course = {
        "title": "Section Source Alignment Course",
        "sourceRecords": [
            {"id": "input-source-1", "title": "Open notes", "url": "https://example.edu"},
            {"id": "input-source-2", "title": "Focused notes", "url": "https://example.edu/focused"},
        ],
        "sourceIds": ["input-source-1", "input-source-2"],
        "metadata": {
            "generationPlan": {"planningSource": "source_packet_outline"},
            "sourceCorpusSynthesis": {"sourcePacket": {"quality": {"status": "usable", "conceptCoverageRatio": 1}}},
            "courseBuildOutline": {
                "contractVersion": "course-outline-from-source-packet-v1",
                "modules": [{"title": "Module 1", "sections": [{"title": "Stoichiometry", "sourceIds": ["input-source-2"]}]}],
            },
        },
        "modules": [
            {
                "id": "module-1",
                "title": "Module 1",
                "sections": [
                    {
                        "id": "section-1",
                        "title": "Stoichiometry",
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": ["input-source-1"],
                        "metadata": {
                            "generationOutline": {
                                "plannedConceptKeywords": ["stoichiometry"],
                                "plannedSourceIds": ["input-source-2"],
                            }
                        },
                        "content": [{"type": "text", "value": "Stoichiometry connects reactions to quantities."}],
                    },
                    {
                        "id": "summary-1",
                        "title": "Module 1 Concept Review",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "sourceIds": ["input-source-1"],
                        "content": [{"type": "heading", "title": "Module concepts"}],
                    },
                ],
            }
        ],
    }

    failed = run_course_quality_evals(course)
    failed_outline = next(dimension for dimension in failed["dimensions"] if dimension["key"] == "generation_outline_coverage")
    course["modules"][0]["sections"][0]["sourceIds"] = ["input-source-2"]
    passed = run_course_quality_evals(course)
    passed_outline = next(dimension for dimension in passed["dimensions"] if dimension["key"] == "generation_outline_coverage")

    assert failed_outline["status"] == "failed"
    assert failed_outline["metrics"]["sourceAlignmentRatio"] == 0
    assert "input-source-2" in failed_outline["findings"][0]["message"]
    assert passed_outline["metrics"]["sourceAlignmentRatio"] == 1


def test_course_quality_evals_fail_inline_citations_without_local_source_support() -> None:
    course = {
        "title": "Inline Citation Source Course",
        "sourceRecords": [{"id": "source-1"}, {"id": "source-2"}],
        "sourceIds": ["source-1", "source-2"],
        "modules": [{"sections": [{"sourceIds": ["source-1"], "content": [{"type": "text", "value": "Stoichiometry uses mole ratios [2].", "sourceIds": ["source-1"]}]}]}],
    }

    report = run_course_quality_evals(course)
    sources = next(dimension for dimension in report["dimensions"] if dimension["key"] == "source_grounding")

    assert sources["status"] == "failed"
    assert sources["metrics"]["inlineCitationIssueCount"] == 1
    assert any("Inline citation markers" in finding["message"] for finding in sources["findings"])


def test_course_quality_evals_fail_sources_not_mapped_to_section_concepts() -> None:
    course = {
        "title": "Mapped Section Source Course",
        "sourceRecords": [{"id": "source-1"}, {"id": "source-2"}],
        "sourceIds": ["source-1", "source-2"],
        "metadata": {"sourceSlots": [{"requiredConceptId": "stoichiometry", "primarySourceId": "source-1"}]},
        "modules": [
            {
                "sections": [
                    {
                        "id": "stoichiometry-section",
                        "title": "Stoichiometry",
                        "sourceIds": ["source-2"],
                        "content": [
                            {"type": "text", "value": "Stoichiometry uses balanced equations.", "sourceIds": ["source-2"]},
                            {"type": "conceptCard", "title": "Stoichiometry", "description": "Mole-ratio reasoning.", "sourceIds": ["source-1"]},
                        ],
                    }
                ]
            }
        ],
    }

    report = run_course_quality_evals(course)
    sources = next(dimension for dimension in report["dimensions"] if dimension["key"] == "source_grounding")

    assert sources["status"] == "failed"
    assert any("not mapped to its concepts" in finding["message"] for finding in sources["findings"])


def test_agent_response_accepts_local_provider_response_fallback_text() -> None:
    content = extract_message_content(
        {"model": "kimi-k2.6:cloud", "response": '{"title":"Generated Course"}', "done": True},
        "ollama-chat",
    )

    assert content == '{"title":"Generated Course"}'


def test_artifact_only_script_review_rejects_caption_like_notes_without_word_quotas() -> None:
    def course_with_notes(notes: str) -> dict:
        return {
            "metadata": {"contentComposition": "independent-artifacts-v1"},
            "modules": [{"sections": [{
                "pageType": "learn",
                "content": [{"type": "slideshow", "presentationDocument": {"slides": [{
                    "notes": notes,
                    "objects": [{"type": "text", "text": "Mass number equals proton count plus neutron count"}],
                }]}}],
            }]}],
        }

    caption = _eval_instructional_substance(course_with_notes(
        "Mass number equals proton count plus neutron count."
    ))
    explanation = _eval_instructional_substance(course_with_notes(
        "Mass number is the count for one nuclide. Because each neutron adds one nucleon, "
        "compare two atoms with the same proton count: their different neutron counts make them isotopes. "
        "For example, calculate neutron count by subtracting atomic number from mass number, "
        "then check that changing neutrons does not change the element."
    ))

    assert caption["metrics"]["scriptCoverageRatio"] == 0
    assert explanation["metrics"]["scriptCoverageRatio"] == 1


def test_artifact_only_script_review_recognizes_explanatory_calculation_language() -> None:
    course = {
        "metadata": {"contentComposition": "independent-artifacts-v1"},
        "modules": [{"sections": [{
            "pageType": "learn",
            "content": [{"type": "slideshow", "presentationDocument": {"slides": [{
                "notes": "Balanced-equation coefficients represent relative mole amounts. First convert the given quantity, then use the ratio to calculate the requested amount.",
                "objects": [{"type": "equation", "latex": "n_1/n_2"}],
            }]}}],
        }]}],
    }

    substance = _eval_instructional_substance(course)

    assert substance["metrics"]["scriptCoverageRatio"] == 1


def test_vertical_understanding_reads_resolved_artifact_instruction_and_assessment_evidence() -> None:
    course = {
        "prerequisites": ["Use multiplication and division"],
        "metadata": {"contentComposition": "independent-artifacts-v1", "sourceSlots": [{"primarySourceId": "source-1"}]},
        "modules": [{"title": "Foundations to reaction quantities", "sections": [
            {
                "pageType": "learn",
                "title": "Build a calculation from a balanced equation",
                "learningObjectives": ["Calculate quantities and explain each conversion."],
                "content": [{"type": "slideshow", "presentationDocument": {"slides": [{
                    "title": "Then use the mole ratio",
                    "notes": "First convert the mass, then compare the available quantities and explain the result.",
                }]}}],
            },
            {
                "pageType": "apply",
                "title": "Practice and self-study assessment",
                "content": [{"type": "assessmentActivity", "assessmentDocument": {
                    "title": "Mastery evidence",
                    "tasks": [{"type": "quiz", "title": "Assess reaction stoichiometry"}],
                }}],
            },
        ]}],
    }

    vertical = _eval_vertical_understanding(course)

    assert vertical["metrics"]["hasProgressionSignal"] == 1
    assert vertical["metrics"]["hasPracticeSignal"] == 1
    assert vertical["metrics"]["hasMasterySignal"] == 1
