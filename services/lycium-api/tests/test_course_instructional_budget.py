from __future__ import annotations

import pytest

from app.course_planning_contracts import (
    CourseSectionPlans,
    allocate_instructional_minutes,
    course_instructional_budget,
)


def test_course_budget_separates_explicit_instruction_time_from_credit_estimate() -> None:
    assert course_instructional_budget(minutes=840, credits=4) == {
        "minutes": 840,
        "origin": "requested",
        "basis": "Explicitly supplied classroom-equivalent instructional duration.",
    }
    estimated = course_instructional_budget(minutes=None, credits=4)
    assert estimated["minutes"] == 3000
    assert estimated["origin"] == "estimated_from_credits"
    assert "Not an institutional workload" in estimated["basis"]


def test_instructional_allocation_reconciles_and_respects_explicit_section_minutes() -> None:
    rows = [{"learningObjectives": ["a"], "instructionalMinutes": 20}, {"learningObjectives": ["a", "b"], "instructionalWeight": 3}, {}]
    allocated = allocate_instructional_minutes(100, rows)
    assert sum(allocated) == 100
    assert allocated[0] == 20
    assert allocated[1] > allocated[2]
    with pytest.raises(ValueError, match="exceed"):
        allocate_instructional_minutes(10, [{"instructionalMinutes": 11}])


def test_section_plan_materializes_only_supplied_library_ids_and_reconciles_time() -> None:
    module = {
        "id": "module-1",
        "coverageItems": [{"id": "coverage-1", "mustTeach": ["electron configurations"], "sourceIds": ["book"]}],
        "availableLibrarySections": [{"publicationId": "chem", "publicationTitle": "Chemistry", "editionId": "ed-1", "contentNodeId": "s-6-4", "sectionTitle": "Electron configurations"}],
    }
    plan = CourseSectionPlans.model_validate({"modules": [{"moduleId": "module-1", "sections": [{
        "title": "Configurations", "objective": "Write a ground-state configuration", "assignedCoverageItemIds": ["coverage-1"],
        "mustTeach": ["electron configurations"], "librarySectionIds": ["s-6-4"], "instructionalMinutes": 35,
    }]}]})
    result = plan.materialize([module])["module-1"][0]
    assert result["instructionalMinutes"] == 35
    assert result["librarySections"][0]["editionId"] == "ed-1"

    invalid = CourseSectionPlans.model_validate({"modules": [{"moduleId": "module-1", "sections": [{
        "title": "Configurations", "objective": "Write a ground-state configuration", "assignedCoverageItemIds": ["coverage-1"],
        "mustTeach": ["electron configurations"], "librarySectionIds": ["not-supplied"],
    }]}]})
    with pytest.raises(ValueError, match="outside the supplied"):
        invalid.materialize([module])
