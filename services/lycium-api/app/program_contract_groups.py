from __future__ import annotations

import re
from typing import Any
from app.program_contract_group_rules import PROGRAM_GROUP_RULES
from app.program_contract_inputs import (
    _slugify,
)


def _group_key_for_requirement(requirement: dict[str, Any], _goal: str) -> str:
    origin = requirement.get("origin") if isinstance(requirement.get("origin"), dict) else {}
    concepts = origin.get("concepts") if isinstance(origin.get("concepts"), list) else []
    haystack = " ".join([str(requirement.get("title") or ""), *(str(concept) for concept in concepts)]).lower()
    best_key = ""
    best_score = 0
    for key, _label, keywords in PROGRAM_GROUP_RULES:
        score = sum(
            1
            for keyword in keywords
            if re.search(rf"(?<![a-z0-9]){re.escape(keyword.lower())}(?![a-z0-9])", haystack)
        )
        if score > best_score:
            best_key = key
            best_score = score
    if best_key:
        return best_key
    return "applied"


def _fallback_group_label(index: int) -> str:
    labels = ["Foundations", "Core Practice", "Applied Depth", "Professional Evidence"]
    return labels[min(index, len(labels) - 1)]


def _group_requirements(goal: str, course_requirements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    buckets: dict[str, list[dict[str, Any]]] = {}
    for requirement in course_requirements:
        buckets.setdefault(_group_key_for_requirement(requirement, goal), []).append(requirement)
    ordered_keys = [key for key, _label, _keywords in PROGRAM_GROUP_RULES if key in buckets]
    if "applied" in buckets:
        ordered_keys.append("applied")
    if len(ordered_keys) < 3 and len(course_requirements) >= 4:
        chunk_count = min(3, len(course_requirements))
        chunk_size = max(1, (len(course_requirements) + chunk_count - 1) // chunk_count)
        buckets = {f"fallback-{index}": course_requirements[index * chunk_size : (index + 1) * chunk_size] for index in range(chunk_count)}
        ordered_keys = list(buckets)
    groups: list[dict[str, Any]] = []
    label_by_key = {key: label for key, label, _keywords in PROGRAM_GROUP_RULES}
    for index, key in enumerate(ordered_keys, start=1):
        requirements = buckets[key]
        label = label_by_key.get(key, _fallback_group_label(index - 1))
        groups.append(
            {
                "id": f"group-{index:02d}-{_slugify(label)}",
                "title": label,
                "displayName": label,
                "description": f"Develops {label.lower()} needed for {goal}.",
                "groupKind": "cluster",
                "clusterType": "core" if index <= 2 else "specialization",
                "purpose": f"Organize source-backed requirements into a coherent {label.lower()} cluster.",
                "learningOutcomes": [
                    {
                        "id": f"outcome-{index:02d}-explain-{_slugify(label)}",
                        "statement": f"Explain the important ideas in {label.lower()}.",
                    },
                    {
                        "id": f"outcome-{index:02d}-apply-{_slugify(label)}",
                        "statement": f"Apply {label.lower()} work to authentic problems in {goal}.",
                    },
                ],
                "requirements": requirements,
                "completionRule": {"type": "complete_all"},
                "estimatedHours": sum(int(req.get("estimatedHours") or 40) for req in requirements),
            }
        )
    return groups


def _checkpoint_group(goal: str, index: int) -> dict[str, Any]:
    assessment_id = f"assessment-{_slugify(goal)}-integrated-checkpoint"
    return {
        "id": f"group-{index:02d}-checkpoint",
        "title": "Integrated Assessment",
        "displayName": "Integrated Assessment",
        "description": f"Checks whether learners can connect the major requirements in {goal}.",
        "groupKind": "cluster",
        "clusterType": "lab",
        "purpose": "Require explicit assessment evidence before capstone work.",
        "learningOutcomes": [
            {
                "id": "outcome-integrated-synthesis",
                "statement": "Synthesize required concepts across the program.",
            },
            {
                "id": "outcome-integrated-feedback",
                "statement": "Use assessment feedback to identify gaps.",
            },
        ],
        "requirements": [
            {
                "id": "req-integrated-assessment",
                "type": "pass_assessment",
                "title": "Integrated Program Checkpoint",
                "description": f"Pass a cumulative checkpoint covering the core requirements for {goal}.",
                "assessmentId": assessment_id,
                "minScore": 80,
                "required": True,
                "estimatedHours": 4,
            }
        ],
        "completionRule": {"type": "pass_assessment", "assessmentId": assessment_id, "minScore": 80},
        "estimatedHours": 4,
    }


def _capstone_group(goal: str, index: int) -> dict[str, Any]:
    project_id = f"project-{_slugify(goal)}-capstone"
    return {
        "id": f"group-{index:02d}-capstone",
        "title": "Capstone and Portfolio Evidence",
        "displayName": "Capstone and Portfolio Evidence",
        "description": f"Requires learners to produce reviewable evidence that they can use {goal} in practice.",
        "groupKind": "capstone",
        "clusterType": "capstone",
        "purpose": "Turn learning into a durable portfolio artifact.",
        "learningOutcomes": [
            {
                "id": "outcome-capstone-plan",
                "statement": "Plan and complete an integrated capstone artifact.",
            },
            {
                "id": "outcome-capstone-evidence",
                "statement": "Explain evidence of mastery to reviewers.",
            },
        ],
        "requirements": [
            {
                "id": "req-capstone-project",
                "type": "submit_project",
                "title": "Capstone Project",
                "description": f"Submit a capstone project that demonstrates the program outcomes for {goal}.",
                "projectId": project_id,
                "artifactType": "portfolio",
                "requiredEvidence": ["project artifact", "technical or reflective writeup", "source-backed rationale"],
                "required": True,
                "estimatedHours": 24,
            },
            {
                "id": "req-portfolio-review",
                "type": "pass_assessment",
                "title": "Portfolio Review",
                "description": "Pass a final review of the capstone evidence and supporting course artifacts.",
                "assessmentId": f"assessment-{_slugify(goal)}-portfolio-review",
                "minScore": 80,
                "required": True,
                "estimatedHours": 3,
            },
        ],
        "completionRule": {"type": "complete_all"},
        "estimatedHours": 27,
    }


def _dependency_edges(groups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {"fromNodeId": previous["id"], "toNodeId": current["id"], "type": "recommended"}
        for previous, current in zip(groups, groups[1:])
    ]
