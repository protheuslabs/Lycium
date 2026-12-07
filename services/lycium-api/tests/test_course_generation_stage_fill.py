from __future__ import annotations

from app.course_generation_stage_workflows import (
    SECTION_FILL_CONTRACT,
    run_course_module_outline_workflow,
    run_module_apply_section_workflow,
    run_module_section_plan_workflow,
    run_section_fill_workflow,
)

from stage_workflow_fixtures import (
    _source_packet,
)


def test_section_fill_workflow_produces_section_with_generation_outline_metadata() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module = outline["modules"][0]
    section_plan_result = run_module_section_plan_workflow(module)
    section_plan = section_plan_result["artifacts"]["sectionPlans"][0]
    planned_section = section_plan_result["artifacts"]["plannedSections"][0]

    result = run_section_fill_workflow(
        section_plan,
        planned_section=planned_section,
        module_outline=section_plan_result["artifacts"]["plannedModule"],
    )

    assert result["contractVersion"] == SECTION_FILL_CONTRACT
    assert result["stage"] == "section_fill_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["replacedPlannedEmptySection"] is True
    assert planned_section["content"] == []
    section = result["artifacts"]["section"]
    assert section["id"] == planned_section["id"]
    assert section["title"] == planned_section["title"]
    assert section["pageType"] == "learn"
    assert "description" not in section
    assert section["content"]
    assert section["metadata"]["generationOutline"]["contractVersion"] == "section-generation-outline-v1"
    assert section["metadata"]["generationOutline"]["plannedDescription"] == section_plan["description"]
    worked_example = next(block for block in section["content"] if block["type"] == "workedExample")
    assert worked_example["problem"]
    assert worked_example["given"]
    assert worked_example["find"]
    assert worked_example["steps"][0]["equation"]
    assert worked_example["workedAnswer"]
    assert any(block["type"] == "conceptCard" for block in section["content"])


def test_section_fill_workflow_uses_guided_practice_for_humanities_sections() -> None:
    section_plan = {
        "id": "history-section-1",
        "title": "The Fugitive Slave Act and Northern Resistance",
        "description": "Explain how the Fugitive Slave Act changed Northern attitudes toward slavery and compromise.",
        "pageType": "learn",
        "sectionType": "lesson",
        "sourceIds": ["source-history"],
        "learningObjectives": ["Explain a cause-and-effect historical interpretation using evidence."],
        "conceptKeywords": ["Fugitive Slave Act of 1850", "Northern resistance", "sectional compromise"],
    }

    result = run_section_fill_workflow(
        section_plan,
        module_outline={
            "id": "history-module-1",
            "title": "Module 4: Sectional Crisis",
            "learningObjectives": ["Interpret causes of sectional conflict."],
        },
    )

    assert result["status"] == "passed"
    content = result["artifacts"]["section"]["content"]
    assert not any(block["type"] == "workedExample" for block in content)
    guided_practice = next(block for block in content if block.get("heading") == "Guided practice")
    assert guided_practice["type"] == "text"
    assert "interpretation" in guided_practice["value"].lower()


def test_section_fill_pins_valid_generated_presentation_snapshot_by_content_hash() -> None:
    presentation = {
        "version": 1,
        "id": "draft-presentation",
        "title": "Atomic identity",
        "theme": "scientific-blue",
        "slides": [{
            "id": "slide-1", "title": "Proton count defines an element", "layout": "blank", "background": "#ffffff",
            "notes": "Atomic number equals proton count.", "learningObjectives": ["Identify an element by atomic number."],
            "transition": "instant", "objects": [],
        }],
        "assets": [],
        "courseAssociation": {"courseId": "", "lessonId": "atomic-identity", "resourceIds": ["source-1"]},
    }
    generated_section = {"id": "atomic-identity", "title": "Atomic identity", "pageType": "learn", "sectionType": "lesson", "content": [{"type": "slideshow", "presentationDocument": presentation}]}
    plan = {"id": "atomic-identity", "title": "Atomic identity", "pageType": "learn", "sectionType": "lesson", "sourceIds": ["source-1"]}
    first = run_section_fill_workflow(plan, generated_section=generated_section)["artifacts"]["section"]["content"][0]
    second = run_section_fill_workflow(plan, generated_section=generated_section)["artifacts"]["section"]["content"][0]

    assert first["presentationRef"].startswith("lycium-presentation-sha256:")
    assert first["presentationVersion"] == 1
    assert first["presentationRef"] == second["presentationRef"]
    assert first["presentationDocument"] == presentation


def test_artifact_only_section_fill_rejects_legacy_fallback_and_loose_content() -> None:
    plan = {"id": "lesson", "title": "Lesson", "pageType": "learn", "sectionType": "lesson"}
    outline = {"id": "module", "title": "Module 1", "contentComposition": "independent-artifacts-v1"}

    missing = run_section_fill_workflow(plan, module_outline=outline)
    loose = run_section_fill_workflow(
        plan,
        module_outline=outline,
        generated_section={"id": "lesson", "title": "Lesson", "pageType": "learn", "content": [{"type": "text", "value": "Article content"}]},
    )

    assert missing["status"] == "failed"
    assert loose["status"] == "failed"
    assert any("loose learner-facing blocks" in issue["message"] for issue in loose["issues"])


def test_artifact_only_apply_accepts_standalone_assessment_without_course_question_blocks() -> None:
    module_outline = {"id": "module-1", "title": "Module 1", "contentComposition": "independent-artifacts-v1"}
    lesson = {"id": "lesson-1", "title": "Lesson", "pageType": "learn", "sectionType": "lesson", "content": [{"type": "slideshow", "presentationRef": "presentation-1", "presentationVersion": 1}]}
    assessment = {
        "format": "lycium-assessment", "version": 1, "id": "assessment-1", "revision": 1,
        "title": "Practice", "description": "Apply the taught method.", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{
            "id": "question-1", "type": "quiz", "title": "Reasoning", "instructions": "Use the taught method.",
            "data": {"questions": [{"id": "q1", "question": "A taught question?", "options": ["A", "B"], "answers": [0]}]},
        }],
    }
    generated = {"id": "module-1-apply", "title": "Apply", "pageType": "apply", "sectionType": "assignment", "content": [{
        "type": "assessmentActivity", "assessmentRef": "assessment-1", "assessmentVersion": 1, "assessmentDocument": assessment,
    }]}

    result = run_module_apply_section_workflow(module_outline, [lesson], generated_section=generated)

    assert result["status"] == "passed"
    assert result["artifacts"]["section"]["content"][0]["type"] == "assessmentActivity"


def test_artifact_only_fixture_runs_slideshow_and_native_instrument_assessment_handoffs() -> None:
    outline = {"id": "module-1", "title": "Module 1", "contentComposition": "independent-artifacts-v1", "learningObjectives": ["Explain a model using evidence."]}
    atom_document = {"version": 1, "protons": 6, "neutrons": 6, "electrons": 6, "orbitals": [], "orbitalSource": "manual"}
    style = {"stroke": "#172033", "fill": "transparent", "strokeWidth": 0, "fontSize": 28, "opacity": 1, "fontFamily": "sans-serif", "textAlign": "left", "dash": "solid", "fontWeight": 600}
    script = "Interpret the model as evidence rather than as the phenomenon itself. Because every representation emphasizes selected features, compare what it preserves with what it leaves out. For example, ask which measured or observed relationships support the claim, then explain why a different representation could reveal another part of the same system."
    presentation = {
        "version": 1, "id": "fixture-lecture", "title": "A model and its evidence", "theme": "scientific-blue", "assets": [],
        "courseAssociation": {"courseId": "fixture-course", "lessonId": "lesson-1", "resourceIds": []},
        "slides": [{
            "id": "slide-1", "title": "Model the claim", "layout": "blank", "background": "#ffffff",
            "notes": script,
            "lecture": {"sentences": [{"id": "model-evidence", "text": script}], "cues": [{"sentenceId": "model-evidence", "targetLineageId": "app-1-lineage", "state": {"atomDocument": atom_document}}]},
            "learningObjectives": ["Explain a model using evidence."],
            "objects": [{
                "id": "app-1", "instanceId": "app-1-instance", "lineageId": "app-1-lineage", "type": "slide-application",
                "applicationId": "atom-studio", "config": {"atomDocument": atom_document, "atomMode": "assessment"},
                "interactionMode": "readonly", "permissions": {"allowInteraction": False, "allowAssistance": False},
                "x": 100, "y": 100, "width": 500, "height": 360, "rotation": 0, "layer": 0, "style": style,
            }],
        }],
    }
    lesson_result = run_section_fill_workflow(
        {"id": "lesson-1", "title": "Model and evidence", "pageType": "learn", "sectionType": "lesson"},
        module_outline=outline,
        generated_section={"id": "lesson-1", "title": "Model and evidence", "pageType": "learn", "sectionType": "lesson", "content": [{"type": "slideshow", "presentationDocument": presentation}]},
    )
    assessment = {
        "format": "lycium-assessment", "version": 1, "id": "fixture-assessment", "revision": 1,
        "title": "Use a model", "description": "Apply the preceding lesson.", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{
            "id": "construct", "type": "atom", "title": "Construct a specified state", "instructions": "Use Atom Studio to produce the requested atomic configuration.",
            "initialDocument": atom_document, "requirements": {"protons": 6, "neutrons": 8, "electrons": 6, "elementSymbol": "C", "massNumber": 14, "charge": 0},
        }],
    }
    apply_result = run_module_apply_section_workflow(
        outline, [lesson_result["artifacts"]["section"]],
        generated_section={"id": "apply-1", "title": "Apply the model", "pageType": "apply", "sectionType": "assessment", "content": [{"type": "assessmentActivity", "assessmentRef": assessment["id"], "assessmentVersion": 1, "assessmentDocument": assessment}]},
    )

    assert lesson_result["status"] == "passed", lesson_result["issues"]
    assert apply_result["status"] == "passed", apply_result["issues"]
    assert lesson_result["artifacts"]["section"]["content"][0]["presentationDocument"]["slides"][0]["objects"][0]["config"]["atomDocument"] == atom_document
    assert apply_result["artifacts"]["section"]["content"][0]["assessmentDocument"]["tasks"][0]["requirements"]["massNumber"] == 14


def test_section_fill_rejects_unsupported_nested_presentation_applications() -> None:
    presentation = {
        "version": 1, "id": "deck", "title": "Nested", "theme": "scientific-blue", "assets": [],
        "courseAssociation": {"courseId": "", "lessonId": "lesson", "resourceIds": []},
        "slides": [{"id": "slide", "title": "Slide", "layout": "blank", "background": "#fff", "notes": "", "learningObjectives": [], "objects": [{
            "id": "app", "instanceId": "app-instance", "lineageId": "app-lineage", "type": "slide-application", "applicationId": "slideshow",
            "config": {}, "interactionMode": "interactive", "permissions": {"allowInteraction": True, "allowAssistance": True},
            "x": 0, "y": 0, "width": 100, "height": 100, "rotation": 0, "layer": 0,
            "style": {"stroke": "transparent", "fill": "transparent", "strokeWidth": 0, "fontSize": 24, "opacity": 1, "fontFamily": "sans-serif", "textAlign": "left", "dash": "solid", "fontWeight": 400},
        }]}],
    }
    result = run_section_fill_workflow({"id": "lesson", "title": "Lesson", "pageType": "learn", "sourceIds": []}, generated_section={"id": "lesson", "title": "Lesson", "content": [{"type": "slideshow", "presentationDocument": presentation}]})

    assert result["status"] == "failed"
    assert any("unsupported embedded application" in issue["message"] for issue in result["issues"])


def test_section_fill_workflow_blocks_unfilled_planned_empty_section() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module = outline["modules"][0]
    section_plan_result = run_module_section_plan_workflow(module)
    section_plan = section_plan_result["artifacts"]["sectionPlans"][0]
    planned_section = section_plan_result["artifacts"]["plannedSections"][0]

    result = run_section_fill_workflow(
        section_plan,
        planned_section=planned_section,
        generated_section=planned_section,
        module_outline=section_plan_result["artifacts"]["plannedModule"],
    )

    assert result["status"] == "failed"
    assert result["metrics"]["contentBlockCount"] == 0
    assert result["metrics"]["replacedPlannedEmptySection"] is False
    assert any(issue["location"] == "content" for issue in result["issues"])


def test_section_fill_workflow_keeps_only_explicitly_used_source_refs() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module = outline["modules"][0]
    section_plan = run_module_section_plan_workflow(module)["artifacts"]["sectionPlans"][0]

    result = run_section_fill_workflow(
        section_plan,
        generated_section={
            "id": "generated-lesson",
            "title": "Generated Lesson",
            "pageType": "learn",
            "sectionType": "lesson",
            "sourceIds": ["unused-source"],
            "content": [
                {
                    "type": "text",
                    "value": "This block explicitly uses the source-motion reference.",
                    "sourceIds": ["source-motion", "unknown-source"],
                },
                {"type": "heading", "title": "Concepts introduced"},
                {
                    "type": "conceptCard",
                    "title": "Velocity",
                    "description": "Velocity connects motion to time.",
                },
            ],
        },
        module_outline=module,
    )

    section = result["artifacts"]["section"]

    assert result["status"] == "passed"
    assert result["metrics"]["sourceIdCount"] == 1
    assert result["metrics"]["plannedSourceIdCount"] == 1
    assert section["sourceIds"] == ["source-motion"]
    assert section["content"][0]["sourceIds"] == ["source-motion"]
    assert "sourceIds" not in section["content"][2]
