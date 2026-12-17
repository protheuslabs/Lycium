from __future__ import annotations

import json

from app.course_agent_assessment_prompting import _staged_quiz_messages
from app.course_agent_staged_support import _assessment_document_for_course_section, _course_assessment_reference, _validate_generated_assessment_document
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
    assert len(wrapped) == 1
    activity = wrapped[0]["content"][0]
    assert activity["type"] == "assessmentActivity"
    assessment = activity["assessmentDocument"]
    assert activity["assessmentRef"] == assessment["id"]
    assert activity["assessmentVersion"] == assessment["revision"] == 1
    assert assessment["format"] == "lycium-assessment"
    assert assessment["tasks"][0]["data"]["questions"] == section["content"][0]["questions"]
    assert "quiz" not in {block["type"] for block in wrapped[0]["content"]}


def test_ordinary_heterogeneous_assessment_is_split_into_one_activity_per_course_section() -> None:
    section = {
        "id": "module-3-apply",
        "title": "Apply: Electronic Structure",
        "pageType": "apply",
        "sectionType": "assessment",
        "assessmentDocument": {
            "format": "lycium-assessment", "version": 1, "id": "draft-m3", "revision": 1,
                "title": "Apply: Electronic Structure", "description": "Apply the lesson.", "grading": "graded", "passingScore": 70,
            "completionPolicy": "all_tasks", "tasks": [
                {"id": "read", "type": "reader", "title": "Read", "instructions": "Read the assigned sections.", "reference": {"publicationId": "open-book"}, "required": True},
                {"id": "atom", "type": "atom", "title": "Build chlorine-37", "instructions": "Construct the isotope.", "initialDocument": {"version": 1, "protons": 0, "neutrons": 0, "electrons": 0, "orbitals": [], "orbitalSource": "generated"}, "requirements": {"protons": 17, "neutrons": 20, "electrons": 17}},
                {"id": "write", "type": "response", "title": "Explain a trend", "instructions": "Explain the cause.", "prompt": "Explain the trend.", "required": True},
                {"id": "quiz", "type": "quiz", "title": "Check", "instructions": "Choose an answer.", "data": {"questions": [{"question": "Which rule?", "options": ["Hund", "Pauli"], "answers": [0]}]}},
            ],
        },
    }
    sections = _course_assessment_reference(section, plan={"id": "chem-101"}, module_id="module-3", module_title="Electronic Structure")
    assert [item["metadata"]["assessmentComposition"]["activityType"] for item in sections] == ["reader", "atom", "response", "quiz"]
    assert [item["sectionType"] for item in sections] == ["assignment", "assessment", "assignment", "assessment"]
    assert len({item["content"][0]["assessmentRef"] for item in sections}) == 4
    assert all(len(item["content"][0]["assessmentDocument"]["tasks"]) == 1 for item in sections)


def test_explicit_integrated_assessment_may_retain_heterogeneous_tasks() -> None:
    section = {
        "id": "integrated-final", "metadata": {"assessmentComposition": {"mode": "integrated", "rationale": "Learners build a model and explain the same integrated case."}},
        "assessmentDocument": {
            "format": "lycium-assessment", "version": 1, "id": "integrated-final", "revision": 1,
            "title": "Integrated final", "description": "One integrated case.", "grading": "ungraded", "completionPolicy": "all_tasks",
            "tasks": [{"id": "read", "type": "reader", "title": "Inspect data", "instructions": "Read.", "reference": {"publicationId": "open-book"}, "required": True}, {"id": "response", "type": "response", "title": "Explain", "instructions": "Explain.", "prompt": "Explain the case.", "required": True}],
        },
    }
    sections = _course_assessment_reference(section, plan={"id": "chem-101"}, module_id="module-final", module_title="Integrated Final")
    assert len(sections) == 1
    assert sections[0]["metadata"]["assessmentComposition"]["mode"] == "integrated"
    assert [task["type"] for task in sections[0]["content"][0]["assessmentDocument"]["tasks"]] == ["reader", "response"]


def test_standalone_assessment_identity_is_stable_and_namespaced_by_course_and_module() -> None:
    section = {"content": [{"type": "quiz", "questions": [{"question": "What is a mole?", "options": ["Count", "Mass"], "answers": [0]}]}]}
    first = _assessment_document_for_course_section(section, plan={"id": "chem-101"}, module_id="module-1", module_title="Intro")
    repeated = _assessment_document_for_course_section(section, plan={"id": "chem-101"}, module_id="module-1", module_title="Intro")
    distinct = _assessment_document_for_course_section(section, plan={"id": "chem-102"}, module_id="module-1", module_title="Intro")
    assert first and repeated and distinct
    assert first["id"] == repeated["id"]
    assert first["id"] != distinct["id"]


def test_workflow_accepts_directly_authored_supported_assessment_tasks() -> None:
    section = {"assessmentDocument": {
        "format": "lycium-assessment", "version": 1, "id": "draft-id", "revision": 1,
        "title": "Atomic identity check", "description": "Apply the lesson.", "grading": "graded",
        "passingScore": 70, "completionPolicy": "all_tasks", "tasks": [{
            "id": "atom-task", "type": "atom", "title": "Build carbon-12",
            "instructions": "Construct a neutral carbon-12 atom.",
            "initialDocument": {"version": 1, "protons": 0, "neutrons": 0, "electrons": 0, "orbitals": [], "orbitalSource": "generated"},
            "requirements": {"protons": 6, "neutrons": 6, "electrons": 6, "requireGroundState": True},
        }],
    }}
    assert _validate_generated_assessment_document(section["assessmentDocument"]) is None
    document = _assessment_document_for_course_section(section, plan={"id": "chem-101"}, module_id="atomic-identity", module_title="Atomic Identity")
    assert document and document["tasks"][0]["type"] == "atom"
    assert document["id"].startswith("assessment-")


def test_generated_ungraded_reading_and_video_tasks_cannot_claim_grades() -> None:
    document = {
        "format": "lycium-assessment", "version": 1, "id": "draft-id", "revision": 1,
        "title": "Reading", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{"id": "read", "type": "reader", "title": "Read", "instructions": "Read.", "reference": {"publicationId": "book"}, "required": True}],
    }
    assert "must remain ungraded" in (_validate_generated_assessment_document(document) or "")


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


def test_quality_evaluation_rejects_unjustified_mixed_tasks_in_new_course_sections() -> None:
    assessment = {
        "format": "lycium-assessment", "version": 1, "id": "mixed", "revision": 1,
        "title": "Mixed", "description": "", "grading": "ungraded", "completionPolicy": "all_tasks",
        "tasks": [
            {"id": "r", "type": "reader", "title": "Read", "instructions": "Read.", "reference": {"publicationId": "book"}, "required": True},
            {"id": "w", "type": "response", "title": "Explain", "instructions": "Explain.", "prompt": "Explain.", "required": True},
        ],
    }
    course = {"metadata": {"contentComposition": "independent-artifacts-v1"}, "modules": [{"sections": [{"pageType": "apply", "content": [{"type": "assessmentActivity", "assessmentDocument": assessment}]}]}]}
    report = _eval_assessment(course)
    assert any("heterogeneous Assessment tasks" in finding["message"] for finding in report["findings"])
    course["modules"][0]["sections"][0]["metadata"] = {"assessmentComposition": {"mode": "integrated", "rationale": "Learners read and respond to one integrated evidence case."}}
    report = _eval_assessment(course)
    assert not any("heterogeneous Assessment tasks" in finding["message"] for finding in report["findings"])


def test_generated_task_requires_versioned_numeric_snapshot():
    document = {
        "format": "lycium-assessment", "version": 1, "id": "test-generated", "revision": 1,
        "title": "Generated practice", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks",
        "tasks": [{"id": "generated-1", "type": "generated", "title": "Linear equation",
                   "instructions": "Enter a number.", "question": {
                       "type": "numeric-entry", "answer": 3,
                       "procedural": {"familyId": "sat-solve-linear-equation", "familyRevision": 1, "seed": 42}
                   }}],
    }
    assert _validate_generated_assessment_document(document) is None
    document["tasks"][0]["question"]["procedural"]["seed"] = -1
    assert "snapshot" in (_validate_generated_assessment_document(document) or "")


def test_multipart_task_uses_shared_contract():
    document = {
        "format": "lycium-assessment", "version": 1, "id": "multipart-test", "revision": 1,
        "title": "Density", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{
            "id": "task", "type": "multipart", "title": "Density", "instructions": "Complete both parts.",
            "definition": {"parts": [
                {"id": "a", "prompt": "Find density.", "weight": 2, "interaction": {"type": "numeric", "answer": 3, "tolerance": 0}, "feedback": "12/4 = 3."},
                {"id": "b", "prompt": "Find mass.", "weight": 2, "interaction": {"type": "numeric", "answer": 15, "tolerance": 0},
                 "feedback": "3 times 5 = 15.", "carriedForward": {"partId": "a", "operation": "multiply", "operand": 5, "credit": 1}},
            ]},
        }],
    }
    assert _validate_generated_assessment_document(document) is None
    document["tasks"][0]["definition"]["parts"][1]["weight"] = -1
    assert "invalid definition" in (_validate_generated_assessment_document(document) or "")
    document["tasks"][0]["definition"]["parts"][1]["weight"] = 2
    document["tasks"][0]["definition"]["parts"][1]["carriedForward"]["partId"] = "unknown"
    assert "carried-forward" in (_validate_generated_assessment_document(document) or "")
