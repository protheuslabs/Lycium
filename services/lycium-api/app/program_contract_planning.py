from __future__ import annotations

import re
from typing import Any
from app.program_course_scaffold import apply_existing_course_links, build_course_scaffold_plan
from app.program_contract_inputs import (
    PROGRAM_BRIEF_CONTRACT_VERSION,
    REQUIREMENT_GROUP_PLAN_CONTRACT_VERSION,
    _slugify,
    _items,
    _normalize_program_level,
    _program_type_for_goal,
    _program_field_for_goal,
    _readable_title,
    _goal_focus_title,
    _program_title_for_goal,
    _extract_requirement_origins,
)
from app.program_contract_requirements import (
    _fallback_course_terms,
    _course_requirement_from_origin,
    _fallback_course_requirement,
)
from app.program_contract_groups import (
    _group_requirements,
    _checkpoint_group,
    _capstone_group,
    _dependency_edges,
)


def _target_audience_for(level: str, program_type: str, field: str) -> str:
    if program_type == "career_path":
        return f"learners preparing for entry-level or advancing professional work in {field.lower()}"
    if program_type == "degree_equivalent":
        return f"{level.replace('_', ' ')} learners seeking a structured {field.lower()} curriculum"
    if program_type == "certificate":
        return f"learners seeking a focused certificate-style path in {field.lower()}"
    return f"self-directed learners building capability in {field.lower()}"


def _brief_course_signals(
    *,
    goal: str,
    desired_course_count: int,
    field: str,
    benchmark_context: dict[str, Any] | None,
) -> tuple[list[dict[str, Any]], str, str | None]:
    origins = _extract_requirement_origins(benchmark_context, desired_course_count)
    if origins:
        requirements = [_course_requirement_from_origin(goal, origin, index) for index, origin in enumerate(origins, start=1)]
        return requirements, "benchmark_informed", None
    fallback_terms, fallback_template = _fallback_course_terms(goal, desired_course_count, field)
    requirements = [
        _fallback_course_requirement(goal, title, index, template_key=fallback_template)
        for index, title in enumerate(fallback_terms, start=1)
    ]
    return requirements, "prompt_inferred", fallback_template


def _brief_group_plan(goal: str, requirements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups = _group_requirements(_goal_focus_title(goal), requirements)
    group_plans: list[dict[str, Any]] = []
    for index, group in enumerate(groups, start=1):
        group_requirements = _items(group.get("requirements"))
        group_plans.append(
            {
                "id": f"brief-group-{index:02d}-{_slugify(str(group.get('title') or index))}",
                "title": str(group.get("displayName") or group.get("title") or f"Group {index}"),
                "description": str(group.get("description") or ""),
                "groupKind": str(group.get("groupKind") or "cluster"),
                "clusterType": str(group.get("clusterType") or "core"),
                "requirementThemeCount": len(group_requirements),
                "sampleTopics": [
                    str(requirement.get("title") or "")
                    for requirement in group_requirements[:4]
                    if str(requirement.get("title") or "").strip()
                ],
            }
        )
    return group_plans


def _requirement_theme(requirement: dict[str, Any]) -> dict[str, Any]:
    origin = requirement.get("origin") if isinstance(requirement.get("origin"), dict) else {}
    concepts = origin.get("concepts") if isinstance(origin.get("concepts"), list) else []
    evidence_refs = origin.get("evidenceRefs") if isinstance(origin.get("evidenceRefs"), list) else []
    return {
        "title": str(requirement.get("title") or ""),
        "description": str(requirement.get("description") or ""),
        "importance": str(requirement.get("importance") or "required"),
        "estimatedHours": requirement.get("estimatedHours") or 0,
        "originType": str(origin.get("originType") or origin.get("source") or "generated"),
        "concepts": [str(concept) for concept in concepts if str(concept).strip()][:8],
        "evidenceRefs": [str(ref) for ref in evidence_refs if str(ref).strip()][:8],
    }


def _group_plan_from_group(group: dict[str, Any], index: int) -> dict[str, Any]:
    requirements = _items(group.get("requirements"))
    themes = [_requirement_theme(requirement) for requirement in requirements]
    return {
        "id": f"group-plan-{index:02d}-{_slugify(str(group.get('title') or index))}",
        "title": str(group.get("displayName") or group.get("title") or f"Group {index}"),
        "description": str(group.get("description") or ""),
        "groupKind": str(group.get("groupKind") or "cluster"),
        "clusterType": str(group.get("clusterType") or "core"),
        "purpose": str(group.get("purpose") or ""),
        "learningOutcomes": _items(group.get("learningOutcomes")),
        "requirementThemeCount": len(themes),
        "requirementThemes": themes,
        "sampleTopics": [theme["title"] for theme in themes[:4] if theme.get("title")],
        "estimatedHours": group.get("estimatedHours") or sum(int(theme.get("estimatedHours") or 0) for theme in themes),
        "completionRuleShape": str((group.get("completionRule") if isinstance(group.get("completionRule"), dict) else {}).get("type") or "complete_all"),
    }


def _planned_checkpoint_group(goal: str, index: int) -> dict[str, Any]:
    group = _checkpoint_group(goal, index)
    return {
        "id": f"group-plan-{index:02d}-integrated-assessment",
        "title": str(group.get("title") or "Integrated Assessment"),
        "description": str(group.get("description") or ""),
        "groupKind": str(group.get("groupKind") or "cluster"),
        "clusterType": str(group.get("clusterType") or "lab"),
        "purpose": str(group.get("purpose") or ""),
        "learningOutcomes": _items(group.get("learningOutcomes")),
        "requirementThemeCount": 1,
        "requirementThemes": [
            {
                "title": "Integrated Program Checkpoint",
                "description": f"Assess synthesis across the major requirements for {goal}.",
                "importance": "required",
                "estimatedHours": 4,
                "originType": "program_planning",
                "concepts": ["integrated assessment", "synthesis", "feedback"],
                "evidenceRefs": [],
            }
        ],
        "sampleTopics": ["Integrated Program Checkpoint"],
        "estimatedHours": group.get("estimatedHours") or 4,
        "completionRuleShape": "pass_assessment",
    }


def _planned_capstone_group(goal: str, index: int) -> dict[str, Any]:
    group = _capstone_group(goal, index)
    return {
        "id": f"group-plan-{index:02d}-capstone",
        "title": str(group.get("title") or "Capstone and Portfolio Evidence"),
        "description": str(group.get("description") or ""),
        "groupKind": str(group.get("groupKind") or "capstone"),
        "clusterType": str(group.get("clusterType") or "capstone"),
        "purpose": str(group.get("purpose") or ""),
        "learningOutcomes": _items(group.get("learningOutcomes")),
        "requirementThemeCount": 2,
        "requirementThemes": [
            {
                "title": "Capstone Project",
                "description": f"Produce an integrated portfolio artifact for {goal}.",
                "importance": "required",
                "estimatedHours": 24,
                "originType": "program_planning",
                "concepts": ["portfolio artifact", "capstone synthesis", "source-backed rationale"],
                "evidenceRefs": [],
            },
            {
                "title": "Portfolio Review",
                "description": "Review capstone evidence and supporting artifacts.",
                "importance": "required",
                "estimatedHours": 3,
                "originType": "program_planning",
                "concepts": ["human review", "mastery evidence"],
                "evidenceRefs": [],
            },
        ],
        "sampleTopics": ["Capstone Project", "Portfolio Review"],
        "estimatedHours": group.get("estimatedHours") or 27,
        "completionRuleShape": "complete_all",
    }


def _group_plan_edges(groups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {"fromGroupPlanId": previous["id"], "toGroupPlanId": current["id"], "type": "recommended"}
        for previous, current in zip(groups, groups[1:])
    ]


def build_requirement_group_plan(
    goal: str,
    level: str | None,
    desired_course_count: int,
    benchmark_context: dict[str, Any] | None = None,
    program_brief: dict[str, Any] | None = None,
) -> dict[str, Any]:
    desired_course_count = max(4, min(32, desired_course_count))
    brief = (
        dict(program_brief)
        if isinstance(program_brief, dict)
        else build_program_brief(goal, level, desired_course_count, benchmark_context)
    )
    clean_goal = str(brief.get("sourceGoal") or goal or "").strip()
    field = str(brief.get("field") or _program_field_for_goal(clean_goal))
    course_signals, evidence_mode, fallback_template = _brief_course_signals(
        goal=clean_goal,
        desired_course_count=int(brief.get("desiredCourseCount") or desired_course_count),
        field=field,
        benchmark_context=benchmark_context,
    )
    planned_groups = [
        _group_plan_from_group(group, index)
        for index, group in enumerate(_group_requirements(str(brief.get("focus") or _goal_focus_title(clean_goal)), course_signals), start=1)
    ]
    checkpoint_group = _planned_checkpoint_group(str(brief.get("focus") or clean_goal), len(planned_groups) + 1)
    capstone_group = _planned_capstone_group(str(brief.get("focus") or clean_goal), len(planned_groups) + 2)
    groups = [*planned_groups, checkpoint_group, capstone_group]
    return {
        "contractVersion": REQUIREMENT_GROUP_PLAN_CONTRACT_VERSION,
        "sourceGoal": clean_goal,
        "programBriefTitle": str(brief.get("title") or ""),
        "programType": str(brief.get("programType") or _program_type_for_goal(clean_goal)),
        "field": field,
        "level": str(brief.get("level") or _normalize_program_level(level)),
        "evidence": {
            "mode": evidence_mode,
            "fallbackTemplate": fallback_template,
            "courseSignalCount": len(course_signals),
            "briefBroadRequirementGroupCount": len(_items(brief.get("broadRequirementGroups"))),
        },
        "groups": groups,
        "dependencyPlan": {"edges": _group_plan_edges(groups)},
        "policy": {
            "materializesCourses": False,
            "materializesCourseWrappers": False,
            "requiresCapstone": True,
            "requiresIntegratedAssessment": True,
        },
        "estimatedHours": sum(int(group.get("estimatedHours") or 0) for group in groups),
    }


def build_program_brief(
    goal: str,
    level: str | None,
    desired_course_count: int,
    benchmark_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    desired_course_count = max(4, min(32, desired_course_count))
    clean_goal = re.sub(r"\s+", " ", goal or "").strip()
    program_title = _program_title_for_goal(clean_goal)
    program_focus = _goal_focus_title(clean_goal)
    program_field = _program_field_for_goal(clean_goal)
    program_type = _program_type_for_goal(clean_goal)
    normalized_level = _normalize_program_level(level)
    course_signals, evidence_mode, fallback_template = _brief_course_signals(
        goal=clean_goal,
        desired_course_count=desired_course_count,
        field=program_field,
        benchmark_context=benchmark_context,
    )
    source_slots = benchmark_context.get("sourceSlots") if isinstance(benchmark_context, dict) else []
    benchmarks = benchmark_context.get("curriculumBenchmarks") if isinstance(benchmark_context, dict) else []
    origins = _extract_requirement_origins(benchmark_context, desired_course_count)
    target_audience = _target_audience_for(normalized_level, program_type, program_field)
    target_outcome = (
        f"Learners can demonstrate practical competence in {program_focus.lower()} "
        "through source-backed courses, integrated assessment, and portfolio evidence."
    )
    return {
        "contractVersion": PROGRAM_BRIEF_CONTRACT_VERSION,
        "sourceGoal": clean_goal,
        "title": program_title,
        "shortDescription": f"A structured, source-backed pathway for {program_focus.lower()}.",
        "description": (
            f"A structured, source-backed pathway for {program_focus.lower()}, "
            "organized around curriculum requirements, practice, assessment, and portfolio evidence."
        ),
        "programType": program_type,
        "field": program_field,
        "focus": program_focus,
        "level": normalized_level,
        "targetAudience": target_audience,
        "targetOutcome": target_outcome,
        "desiredCourseCount": desired_course_count,
        "learningOutcomes": [
            {
                "id": "outcome-program-foundations",
                "statement": f"Explain the foundational concepts behind {program_focus.lower()}.",
            },
            {
                "id": "outcome-program-practice",
                "statement": f"Apply {program_focus.lower()} skills to realistic practice or project work.",
            },
            {
                "id": "outcome-program-source-backed-requirements",
                "statement": "Complete source-backed requirements with traceable evidence and assessment checkpoints.",
            },
            {
                "id": "outcome-program-portfolio-evidence",
                "statement": "Produce portfolio or capstone evidence that can be reviewed by a human.",
            },
        ],
        "broadRequirementGroups": _brief_group_plan(clean_goal, course_signals),
        "evidence": {
            "mode": evidence_mode,
            "fallbackTemplate": fallback_template,
            "curriculumBenchmarkCount": len(benchmarks) if isinstance(benchmarks, list) else 0,
            "requirementOriginCount": len(origins),
            "sourceSlotCount": len(source_slots) if isinstance(source_slots, list) else 0,
            "courseSignalCount": len(course_signals),
        },
        "assumptions": [
            "Later workflows will turn this brief into requirement groups and course wrappers.",
            "Courses should remain source-backed before review or publication.",
            "Portfolio or capstone evidence is expected unless a reviewer marks it not applicable.",
        ],
    }


def build_program_contract(
    goal: str,
    level: str | None,
    desired_course_count: int,
    benchmark_context: dict[str, Any] | None = None,
    known_course_ids: set[str] | None = None,
    known_courses: list[dict[str, Any]] | None = None,
    program_brief: dict[str, Any] | None = None,
    requirement_group_plan: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    desired_course_count = max(4, min(32, desired_course_count))
    brief = (
        dict(program_brief)
        if isinstance(program_brief, dict)
        else build_program_brief(goal, level, desired_course_count, benchmark_context)
    )
    program_title = str(brief.get("title") or _program_title_for_goal(goal))
    program_focus = str(brief.get("focus") or _goal_focus_title(goal))
    program_field = str(brief.get("field") or _program_field_for_goal(goal))
    program_type = str(brief.get("programType") or _program_type_for_goal(goal))
    program_level = str(brief.get("level") or _normalize_program_level(level))
    group_plan = (
        dict(requirement_group_plan)
        if isinstance(requirement_group_plan, dict)
        else build_requirement_group_plan(goal, level, desired_course_count, benchmark_context, brief)
    )
    origins = _extract_requirement_origins(benchmark_context, desired_course_count)
    if origins:
        course_requirements = [_course_requirement_from_origin(goal, origin, index) for index, origin in enumerate(origins, start=1)]
        synthesis_mode = "benchmark_first"
        fallback_template = None
    else:
        fallback_terms, fallback_template = _fallback_course_terms(goal, desired_course_count, program_field)
        course_requirements = [
            _fallback_course_requirement(goal, title, index, template_key=fallback_template)
            for index, title in enumerate(fallback_terms, start=1)
        ]
        synthesis_mode = "goal_token_fallback"
    groups = _group_requirements(program_focus, course_requirements)
    groups.append(_checkpoint_group(program_focus, len(groups) + 1))
    groups.append(_capstone_group(program_focus, len(groups) + 1))
    course_scaffold_plan = build_course_scaffold_plan(groups, known_course_ids, known_courses)
    linked_existing_requirement_count = apply_existing_course_links(groups, course_scaffold_plan)
    source_slots = benchmark_context.get("sourceSlots") if isinstance(benchmark_context, dict) else []
    benchmarks = benchmark_context.get("curriculumBenchmarks") if isinstance(benchmark_context, dict) else []
    estimated_hours = sum(int(group.get("estimatedHours") or 0) for group in groups)
    program = {
        "id": f"program-{_slugify(goal)}",
        "title": program_title,
        "description": str(
            brief.get("description")
            or f"A structured, source-backed pathway for {program_focus.lower()}, organized around curriculum requirements and portfolio evidence."
        ),
        "programType": program_type,
        "field": program_field,
        "level": program_level,
        "targetOutcome": str(
            brief.get("targetOutcome")
            or f"Learners can demonstrate practical competence in {program_focus.lower()} through courses, assessments, and portfolio evidence."
        ),
        "learningOutcomes": _items(brief.get("learningOutcomes")) or [
            {
                "id": "outcome-foundational-concepts",
                "statement": f"Explain the foundational concepts behind {program_focus.lower()}.",
            },
            {
                "id": "outcome-source-backed-requirements",
                "statement": "Complete source-backed courses that satisfy program requirements.",
            },
            {
                "id": "outcome-assessment-and-evidence",
                "statement": "Pass integrated assessments and produce portfolio evidence.",
            },
        ],
        "entryRequirements": [
            {
                "id": "entry-general-readiness",
                "type": "demonstrate_competency",
                "competencyId": "general-learning-readiness",
                "title": "General learning readiness",
                "description": "Learners should be ready to read source material, complete practice, and revise work from feedback.",
            }
        ],
        "requirementGroups": groups,
        "dependencyGraph": {"edges": _dependency_edges(groups)},
        "estimatedHours": estimated_hours,
        "masteryPolicy": {
            "minimumMasteryPercent": 80,
            "minimumAssessmentPercent": 80,
            "requiresCapstone": True,
            "remediationPolicy": "recommended",
        },
        "credentialPolicy": {
            "credentialType": "portfolio_record",
            "title": f"{_readable_title(goal)} Portfolio Record",
            "issuer": "Lycium",
            "requiresHumanReview": True,
        },
        "sourceCoverage": {
            "benchmarkCount": len(benchmarks) if isinstance(benchmarks, list) else 0,
            "requirementOriginCount": len(origins),
            "sourceSlotCount": len(source_slots) if isinstance(source_slots, list) else 0,
        },
        "reviewStatus": "draft",
        "version": "0.1.0",
    }
    synthesis = {
        "mode": synthesis_mode,
        "desiredCourseCount": desired_course_count,
        "requirementOriginCount": len(origins),
        "usedRequirementOriginCount": len(course_requirements) if origins else 0,
        "courseRequirementCount": len(course_requirements),
        "requirementGroupCount": len(groups),
        "fallbackTemplate": fallback_template,
        "programBrief": brief,
        "requirementGroupPlan": group_plan,
        "field": program["field"],
        "programType": program["programType"],
        "estimatedHours": estimated_hours,
        "linkedExistingRequirementCount": linked_existing_requirement_count,
        "courseScaffoldPlan": course_scaffold_plan,
    }
    return program, course_requirements, synthesis
