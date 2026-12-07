from __future__ import annotations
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
from tests.course_generation_fixture_builders import artifactize_module_fixture, curriculum_model_fixture


EDITOR_NATIVE_BLOCK_TYPES = {"text", "heading", "conceptCard", "video", "iframe", "quiz"}


def _content_blocks(course: dict[str, Any]) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    for module in course.get("modules", []):
        if not isinstance(module, dict):
            continue
        for section in module.get("sections", []):
            if not isinstance(section, dict):
                continue
            blocks.extend(block for block in section.get("content", []) if isinstance(block, dict))
    return blocks


def test_course_shell_resume_inputs_advance_through_build_task_chain() -> None:
    structure = {
        "title": "Generated Shell",
        "metadata": {
            "courseBuildTask": {
                "contractVersion": "course-build-task-v1",
                "courseId": "generated-shell",
                "title": "Generated Shell",
                "status": "source_gathering",
                "currentStage": "source_gathering",
                "nextAction": "attach_source_packet",
                "requiredInputs": ["source_packet", "concept_source_coverage"],
            }
        },
    }
    source_packet = {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1,
            "conceptCandidateCount": 2,
            "coveredConceptCandidateCount": 2,
            "uncoveredConceptCandidates": [],
        },
    }
    outline = {
        "modules": [
            {
                "title": "Module 1: Foundations",
                "sections": [
                    {
                        "title": "Concept one",
                        "learning_objectives": ["Explain concept one."],
                        "concept_keywords": ["concept one"],
                    },
                    {
                        "title": "Concept two",
                        "learning_objectives": ["Apply concept two."],
                        "concept_keywords": ["concept two"],
                    },
                ],
            }
        ]
    }
    quality_report = {
        "passed": True,
        "score": 0.91,
        "errors": [],
        "gates": [{"gate": "quality_eval", "status": "passed"}],
        "evals": {"dimensions": [{"key": "source_grounding", "status": "passed"}]},
    }

    resumed = apply_course_build_resume_inputs(
        structure,
        source_packet=source_packet,
        outline=outline,
        quality_report=quality_report,
    )
    task = resumed["metadata"]["courseBuildTask"]
    trace = resumed["metadata"]["courseBuildResumeTrace"]
    report = resumed["metadata"]["courseBuildResumeReport"]

    assert task["status"] == "ready_for_review"
    assert task["nextAction"] == "review_and_publish"
    assert [row["inputType"] for row in trace] == ["source_packet", "outline", "quality_report"]
    assert [row["toStatus"] for row in trace] == [
        "outline_ready",
        "section_generation_ready",
        "ready_for_review",
    ]
    assert report["contractVersion"] == "course-build-resume-report-v1"
    assert report["status"] == "ready_for_review"
    assert report["advancedTransitionCount"] == 3
    assert report["blockedTransitionCount"] == 0
    assert [row["contractVersion"] for row in report["transitionReports"]] == [
        "source-packet-transition-report-v1",
        "outline-transition-report-v1",
        "review-transition-report-v1",
    ]


def test_course_shell_resume_derives_outline_from_usable_source_packet() -> None:
    structure = {
        "title": "Source Packet Shell",
        "metadata": {
            "courseBuildTask": {
                "contractVersion": "course-build-task-v1",
                "courseId": "source-packet-shell",
                "title": "Source Packet Shell",
                "status": "source_gathering",
                "currentStage": "source_gathering",
            }
        },
    }
    source_packet = {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1,
            "conceptCandidateCount": 4,
            "coveredConceptCandidateCount": 4,
            "uncoveredConceptCandidates": [],
        },
        "source_documents": [
            {
                "title": "Open course notes",
                "url": "https://example.edu/course-notes",
                "text": "Cell structure, membrane transport, protein synthesis, and enzyme kinetics.",
            }
        ],
    }

    resumed = apply_course_build_resume_inputs(
        structure,
        prompt="Create a biology foundations course",
        source_packet=source_packet,
        desired_module_count=3,
    )
    task = resumed["metadata"]["courseBuildTask"]
    outline = resumed["metadata"]["courseBuildOutline"]
    trace = resumed["metadata"]["courseBuildResumeTrace"]
    report = resumed["metadata"]["courseBuildResumeReport"]

    assert task["status"] == "section_generation_ready"
    assert outline["contractVersion"] == "course-outline-from-source-packet-v1"
    assert len(outline["modules"]) == 3
    assert outline["modules"][0]["sourceIds"] == ["input-source-1"]
    assert outline["modules"][0]["sections"][0]["sourceIds"] == ["input-source-1"]
    assert all(len(module["sections"]) >= 2 for module in outline["modules"])
    assert [row["inputType"] for row in trace] == ["source_packet", "outline"]
    assert report["status"] == "section_generation_ready"
    assert report["transitionCount"] == 2
    assert report["latestInputType"] == "outline"


def test_staged_agent_can_use_course_build_outline_as_plan() -> None:
    resume_course = {
        "title": "Chemistry 105 shell",
        "shortDescription": "A source-backed draft shell.",
        "metadata": {
            "pacingLabel": "Module",
            "courseBuildOutline": {
                "contractVersion": "course-outline-from-source-packet-v1",
                "title": "Chemistry 105",
                "learningObjectives": ["Use stoichiometry to connect formulas and reactions."],
                "modules": [
                    {
                        "id": "module-1",
                        "title": "Atomic structure",
                        "objective": "Explain atoms, isotopes, and periodic patterns.",
                        "sections": [
                            {
                                "id": "section-1-1",
                                "title": "Atomic models",
                                "concept_keywords": ["atom", "isotope", "periodic trend"],
                                "sourceIds": ["source-1"],
                            }
                        ],
                    }
                ],
            },
        },
    }

    plan = _course_build_outline_plan_from_resume_course(resume_course)

    assert plan is not None
    assert plan["planningSource"] == "course_build_outline"
    assert plan["sourceOutlineContract"] == "course-outline-from-source-packet-v1"
    assert plan["title"] == "Chemistry 105"
    assert plan["pacingLabel"] == "Module"
    assert plan["modules"][0]["sections"][0]["concept_keywords"] == ["atom", "isotope", "periodic trend"]


def test_staged_agent_plans_curriculum_from_source_packet_evidence(monkeypatch) -> None:
    source_packet = {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1,
            "conceptCandidateCount": 4,
            "coveredConceptCandidateCount": 4,
            "uncoveredConceptCandidates": [],
        },
        "source_documents": [
            {
                "title": "Open chemistry notes",
                "url": "https://example.edu/chemistry",
                "text": "Stoichiometry, mole ratios, atomic structure, and periodic trends.",
            }
        ],
    }

    plan = _course_build_outline_plan_from_source_packet(
        prompt="Create Chemistry 105",
        source_packet=source_packet,
        desired_module_count=1,
    )

    assert plan is not None
    assert plan["planningSource"] == "source_packet_outline"

    model_fixture = curriculum_model_fixture(
        "Quantitative Chemistry",
        [
            ("Atomic structure", "Determine the proton and neutron counts for a given isotope."),
            ("Mole ratios", "Relate reactant and product amounts using a balanced equation."),
            ("Stoichiometry", "Calculate a theoretical yield from a limiting reactant."),
        ],
        category="natural-sciences-mathematics",
        department="chemistry",
        source_ids=["input-source-1", "invented-source"],
    )

    def fake_module_bundle(**kwargs: Any) -> dict[str, Any]:
        module_outline = kwargs["module_outline"]
        source_ids = kwargs["source_ids"]
        lesson_outline = _module_lesson_outlines(module_outline)[0]
        return {
            "module": {
                "id": "module-1",
                "title": module_outline["title"],
                "sections": [
                    {
                        "id": "section-1",
                        "title": lesson_outline["title"],
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": source_ids[:1],
                        "content": [
                            {"type": "text", "value": "Source-backed lesson draft."},
                            {
                                "type": "conceptCard",
                                "title": "Stoichiometry",
                                "description": "Using source evidence to connect amounts and reactions.",
                                "sourceIds": source_ids[:1],
                            },
                        ],
                    },
                    {
                        "id": "section-quiz",
                        "title": "Quiz: source-backed chemistry",
                        "pageType": "apply",
                        "sectionType": "assessment",
                        "content": [
                            {
                                "type": "quiz",
                                "questions": [
                                    {
                                        "id": f"q{index}",
                                        "question": f"How should learners apply Stoichiometry in source-backed chemistry case {index}?",
                                        "options": [
                                            "Use ratios and evidence to connect amounts and reactions.",
                                            "Choose coefficients without comparing particle amounts.",
                                            "Use the product mass as the only ratio in the reaction.",
                                            "Replace the mole ratio with the count of element symbols.",
                                        ],
                                        "answers": [0],
                                        "conceptIds": ["Stoichiometry"],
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
                        "sourceIds": source_ids[:1],
                        "content": [
                            {"type": "heading", "title": "Module concepts"},
                            {
                                "type": "conceptCard",
                                "title": "Stoichiometry",
                                "description": "Using source evidence to connect amounts and reactions.",
                                "sourceSectionId": "section-1",
                                "sourceIds": source_ids[:1],
                            },
                        ],
                    }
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
    checkpoints: list[dict[str, Any]] = []

    result = generate_course_with_agent_staged(
        prompt="Create Chemistry 105",
        api_key="test",
        provider_id="test",
        level="undergrad",
        language="English",
        source_policy="source-backed",
        desired_module_count=1,
        expected_duration_minutes=60,
        source_packet=source_packet,
        enforce_contract=False,
        on_checkpoint=checkpoints.append,
    )

    checkpoint_course = checkpoints[0]["partial_course"]
    assert checkpoint_course["metadata"]["scope"]["prerequisites"] == ["Interpret ratios and percentages"]
    assert checkpoint_course["metadata"]["scope"]["workload"]["totalMinutes"] == 60
    assert checkpoint_course["metadata"]["scope"]["workload"]["durationOrigin"] == "requested"
    assert checkpoint_course["metadata"]["sourceCorpusSynthesis"]["sourcePacket"]["quality"]["conceptCoverageRatio"] == 1
    assert result.trace["module_planning"]["source"] == "model_plan"
    stage_workflow_stages = [stage["stage"] for stage in result.trace["stage_workflows"]]
    assert stage_workflow_stages == [
        "course_template_generation",
        "course_module_outline_generation",
        "module_section_plan_generation",
        "section_fill_generation",
        "module_apply_section_generation",
        "module_summary_section_generation",
        "module_assembly",
    ]
    assert all(stage["status"] == "passed" for stage in result.trace["stage_workflows"][:3])
    assert result.course["metadata"]["generationPlan"]["planningSource"] == "model_plan"
    assert result.course["metadata"]["courseTemplate"]["handoff"]["nextWorkflow"] == "course-module-outline-workflow-v1"
    assert result.course["metadata"]["courseTemplate"]["sourcePacketHandoff"]["qualityStatus"] == "usable"
    assert result.course["metadata"]["courseTemplate"]["courseCoverageChecklist"]["source"] == "model_curriculum"
    assert all(
        not ({"sections", "sectionPlans", "sectionPlanHints"} & item.keys())
        for item in result.course["metadata"]["courseTemplate"]["courseCoverageChecklist"]["requiredItems"]
    )
    assert result.course["metadata"]["sourceCorpusSynthesis"]["sourcePacket"]["quality"]["conceptCoverageRatio"] == 1
    module = result.course["metadata"]["generationPlan"]["moduleOutlines"][0]
    assert module["sourceIds"] == ["input-source-1"]
    assert [hint["title"] for hint in module["sectionPlanHints"]] == ["Atomic structure", "Mole ratios", "Stoichiometry"]
