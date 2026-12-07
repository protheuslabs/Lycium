"""Compatibility imports for the deterministic course generation stages."""

from app.course_coverage_checklists import (
    COURSE_COVERAGE_CHECKLIST_CONTRACT,
    build_course_coverage_checklist,
    build_course_coverage_checklist_from_source_packet,
)
from app.course_outline_from_source_packet import (
    COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
    SOURCE_PACKET_OUTLINE_CONTRACT_VERSION,
    build_course_module_outline_quality_report,
    build_outline_from_source_packet,
)
from app.course_generation_stage_registry import (
    APPLY_NESTED_REPORT_ARTIFACT_KEYS,
    CLUSTER_GENERATION_CONTRACT,
    CLUSTER_PLAN_CONTRACT,
    CLUSTER_QUALITY_REPORT_CONTRACT,
    COURSE_MODULE_OUTLINE_CONTRACT,
    COURSE_TEMPLATE_ARTIFACT_CONTRACT,
    COURSE_TEMPLATE_CONTRACT,
    COURSE_TEMPLATE_QUALITY_REPORT_CONTRACT,
    COURSE_WRAPPER_GENERATION_CONTRACT,
    MODULE_ASSESSMENT_PLAN_CONTRACT,
    MODULE_APPLY_SECTION_CONTRACT,
    MODULE_ASSEMBLY_CONTRACT,
    MODULE_PROJECT_ASSESSMENT_CONTRACT,
    MODULE_QUIZ_ASSESSMENT_CONTRACT,
    MODULE_SECTION_PLAN_CONTRACT,
    MODULE_SUMMARY_SECTION_CONTRACT,
    PROGRAM_BRIEF_CONTRACT,
    PROGRAM_GENERATION_CONTRACT,
    REQUIREMENT_GROUP_PLAN_CONTRACT,
    SECTION_FILL_CONTRACT,
    STAGE_WORKFLOW_VERSION,
)
from app.program_course_scaffold import (
    COURSE_WRAPPER_QUALITY_REPORT_CONTRACT,
    build_course_scaffold_plan,
    build_course_wrapper_quality_report,
)
from app.course_generation_stage_workflow_types import StageStatus
from app.course_generation_stage_support import (
    _now,
    _items,
    _strings,
    _unique_strings,
    _workflow_result,
    compact_stage_workflow_report,
    compact_module_apply_workflow_reports,
    _issue,
    _status_from_issues,
    _duration_label,
    _packet_quality_value,
    _source_ids_from_packet,
)
from app.course_generation_stage_template import (
    _topic_phrases_from_source_packet,
    _course_template_learning_outcomes,
    _course_template_topic_phrase,
    _course_template_short_description,
    _course_template_outcome,
    _build_course_template_quality_report,
    run_course_template_workflow,
)
from app.course_generation_stage_program import (
    run_program_brief_workflow,
    _has_materialized_course_artifacts,
    _has_course_materialization_payload,
    run_requirement_group_plan_workflow,
    run_program_generation_workflow,
    CLUSTER_CONCEPT_STOPWORDS,
)
from app.course_generation_stage_cluster import (
    _concepts_for_course_kind,
    _cluster_course_kind_from_requirement,
    _cluster_course_kinds,
    _dependency_edges_for,
    _cluster_dependency_profile,
    _cluster_required_concepts,
    _cluster_quality_profile,
    _cluster_quality_report,
    run_cluster_generation_workflow,
)
from app.course_generation_stage_planning import (
    run_course_wrapper_generation_workflow,
    run_course_module_outline_workflow,
    run_module_section_plan_workflow,
)
from app.course_generation_stage_section_fill import (
    _section_source_ids,
    _source_ids_from_value,
    _filter_source_id_refs,
    _strip_source_id_refs,
    _normalize_concept_text,
    _concept_display_name,
    _concept_definition,
    _lesson_core_text,
    _lesson_worked_example_block,
    _lesson_guided_practice_block,
    _lesson_practice_text,
    _normalize_explicit_source_refs,
    _draft_section_from_plan,
    run_section_fill_workflow,
)
from app.course_generation_stage_artifact_validation import (
    _validate_generated_presentation,
    _artifact_only_section_error,
)
from app.course_generation_stage_assessment_plan import (
    _concept_cards_from_sections,
    BAD_QUIZ_TEMPLATE_PHRASES,
    DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    ASSESSMENT_COVERAGE_SCOPE_ALIASES,
    _bounded_ratio,
    _assessment_min_content_coverage_ratio,
    _normalize_assessment_coverage_scope,
    _assessment_coverage_scope,
    _stable_concept_id,
    _section_ids,
    _concept_ids,
    _coverage_item_ids_from_sections,
    _module_assessment_override,
    _module_assessment_text,
    _assessment_kind_for_module,
    _assessment_scale_for_module,
    assessment_coverage_scope_for_module,
    _quiz_question_target,
    run_module_assessment_plan_workflow,
    _concept_title,
)
from app.course_generation_stage_assessment import (
    _make_quiz_question,
    _quiz_question_for_concept,
    _quiz_bad_template_phrase_count,
    _target_concepts_from_assessment_plan,
    _target_concept_ids_from_assessment_plan,
    _concept_ids_from_quiz_questions,
    _concept_ids_from_project_blocks,
    _coverage_ratio,
    _compact_assessment_target_concepts,
    _compact_assessment_spec,
    _section_assessment_plan_metadata,
    _draft_module_quiz_section,
    run_module_quiz_assessment_workflow,
    run_module_project_assessment_workflow,
    _quiz_questions,
    _valid_quiz_question_count,
)
from app.course_generation_stage_apply import (
    run_module_apply_section_workflow,
)
from app.course_generation_stage_assembly import (
    _summary_section_from_sections,
    run_module_summary_section_workflow,
    run_module_assembly_workflow,
    __all__,
)
