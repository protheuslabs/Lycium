"""Compatibility imports for course generation scenarios. Abstractions are organized by responsibility."""

from __future__ import annotations
import re
from typing import Any, Literal
from app.course_generation_scenario_specs import COURSE_SCENARIOS, PROGRAM_SCENARIOS
from app.course_generation_stage_workflows import (
    COURSE_MODULE_OUTLINE_CONTRACT,
    COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
    COURSE_TEMPLATE_ARTIFACT_CONTRACT,
    COURSE_TEMPLATE_QUALITY_REPORT_CONTRACT,
    MODULE_SECTION_PLAN_CONTRACT,
)
from app.course_source_integrity import assess_course_source_integrity
from app.course_quality import assess_course_quality
from app.course_generation_scenario_checks import (
    ScenarioStatus,
    FindingSeverity,
    SCENARIO_EVAL_VERSION,
    SCENARIO_PROMPT_FILLER_PATTERNS,
    list_generation_eval_scenarios,
    _items,
    _has_items,
    _text,
    _strings,
    _normalize,
    _keyword_present,
    _finding,
    _check,
    evaluate_program_generation_scenario,
    _scenario_report,
)
from app.course_generation_scenario_course import (
    _block_text,
    _course_metrics,
    _metadata,
    _source_gap_metrics,
    _evaluate_needs_sources_scenario,
    _coverage_check,
    _specificity_check,
    _source_mapping_check,
    _generation_readiness_check,
    _publish_quality_check,
    evaluate_course_generation_scenario,
)
from app.course_generation_scenario_planning import (
    _contains_materialization_payload,
    _contains_module_outline_materialization_payload,
    _course_template_from_payload,
    _module_outline_from_payload,
    _template_text_blob,
    _module_outline_text_blob,
    _template_title_check,
    _template_handoff_check,
    _template_taxonomy_check,
    _template_description_check,
    evaluate_course_template_generation_scenario,
    _module_outline_shape_check,
    _module_outline_coverage_assignment_check,
    evaluate_course_module_outline_generation_scenario,
)
from app.course_generation_scenario_section_plan import (
    _module_section_plan_reports_from_payload,
    _module_section_plan_checklist_from_payload,
    _module_section_plan_text_blob,
    _planned_section_generation_outline,
    _module_section_plan_shape_check,
    _module_section_plan_coverage_assignment_check,
    evaluate_module_section_plan_generation_scenario,
)
