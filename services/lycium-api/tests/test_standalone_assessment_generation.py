from __future__ import annotations

import json

from app.course_agent_assessment_prompting import _staged_quiz_messages
from app.course_agent_staged_support import _course_assessment_reference
from app.course_quality_evals import _eval_assessment


def test_assessment_prompt_uses_actual_lessons_slides_scripts_readings_and_prior_tasks() -> None:
    messages = _staged_quiz_messages(
        plan={"id": "chem-101", "title": "General Chemistry"},
        module_outline={"title": "Stoichiometry"},
        module_number=2,
        lesson_sections=[
            {
                "id": "m2-l1",
                "title": "Mole relationships",
                "content": [
                    {"type": "text", "value": "Convert between particles and amount using Avogadro's constant."},
                    {"type": "workedExample", "problem": "Find amount from 3.01e23 particles.", "solution": "Divide by Avogadro's constant."},
                    {"type": "slideshow", "title": "Counting particles", "presentationDocument": {"slides": [{"title": "Count atoms", "notes": "Speaker script: explain the representative-particle bridge.", "learningObjectives": ["Convert particles to moles"], "objects": [{"type": "equation", "latex": "n=N/N_A"}, {"type": "text", "text": "divide by Avogadro's constant"}]}]}},
                    {"type": "text", "heading": "Assigned reading", "value": "Read section 6.2 before practice."},
                ],
            }
        ],
        available_source_ids=["chemistry-text"],
        source_context={"sources": [{"excerpt": "Moles connect particle counts to measurable amounts."}]},
        previous_modules=[{"title": "Atomic Structure", "sections": [{"pageType": "apply", "title": "Atom review", "content": [{"type": "quiz", "questions": [{"question": "How many protons are in carbon?", "answers": [0]}]}]}]}],
    )
    payload = json.loads(messages[1]["content"])
    serialized = json.dumps(payload)
    for evidence in ("Avogadro's constant", "3.01e23", "Speaker script", "n=N/N_A", "Read section 6.2", "How many protons are in carbon?"):
        assert evidence in serialized
    assert "actual_instructional_artifacts" in payload
    assert "prior_assignments" in payload
    assert "Do not infer that an assigned reading was taught" in payload["instructional_artifact_rule"]


def test_generated_quiz_is_packaged_as_a_standalone_assessment_reference() -> None:
    section = {
        "id": "module-2-quiz",
        "title": "Quiz: Stoichiometry",
        "pageType": "apply",
        "sectionType": "assessment",
        "content": [{"type": "quiz", "title": "Mole relationships", "questions": [{"id": "q1", "question": "What is one mole?", "options": ["A counting unit", "A mass unit"], "answers": [0]}]}],
    }
    wrapped = _course_assessment_reference(section, plan={"id": "chem-101"}, module_id="module-2", module_title="Stoichiometry")
    assert len(wrapped["content"]) == 1
    activity = wrapped["content"][0]
    assert activity["type"] == "assessmentActivity"
    assessment = activity["assessmentDocument"]
    assert activity["assessmentRef"] == assessment["id"]
    assert activity["assessmentVersion"] == assessment["revision"] == 1
    assert assessment["format"] == "lycium-assessment"
    assert assessment["tasks"][0]["data"]["questions"] == section["content"][0]["questions"]
    assert "quiz" not in {block["type"] for block in wrapped["content"]}


def test_quality_evaluation_reads_question_evidence_from_standalone_assessments() -> None:
    assessment = {
        "format": "lycium-assessment", "version": 1, "id": "chem-101-m1-assessment", "revision": 1,
        "title": "Apply: Module 1", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{"id": "quiz-1", "type": "quiz", "title": "Check", "instructions": "Answer.", "data": {"questions": [
            {"question": "What is one mole?", "options": ["A count", "A mass"], "answers": [0]}
        ]}}],
    }
    report = _eval_assessment({"modules": [{"sections": [{"pageType": "apply", "content": [{"type": "assessmentActivity", "assessmentDocument": assessment}]}]}]})
    assert report["metrics"]["quizCount"] == 1
    assert report["metrics"]["questionCount"] == 1
    assert report["metrics"]["validQuestionRatio"] == 1
    assert report["metrics"]["masteryEvidenceCoverage"] == 1
