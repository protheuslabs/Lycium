from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Callable

from pydantic import ValidationError

from app.config import SETTINGS
from app.course_agent_assembly import (
    CourseGenerationCheckpoint,
    _base_agent_trace,
    _coerce_plan_modules,
    _emit_checkpoint,
    _input_source_records,
    _model_json,
    _partial_course_from_stages,
)
from app.course_agent_contract import normalize_course, validate_course_contract
from app.course_agent_prompting import _course_curriculum_messages, _module_section_plan_messages, _staged_plan_messages
from app.course_agent_providers import assess_agent_model_capability, get_agent_provider
from app.course_agent_staged_support import (
    DEFAULT_MODULE_PARALLELISM,
    _bounded_timeout_seconds,
    _failure_trace_context,
    _generate_module_bundle,
    _infer_pacing_label,
    _plan_timeout_seconds,
    _resume_modules_from_course,
    _resume_trace,
)
from app.course_agent_staged_outline import (
    _course_build_outline_plan_from_resume_course,
    _course_build_outline_plan_from_source_packet,
    _outline_planning_source,
    _source_packet_for_outline,
)
from app.course_agent_types import CourseAgentError, CourseAgentResult
from app.course_agent_library_retrieval import published_library_structures
from app.course_coverage_checklists import build_course_coverage_checklist_from_source_packet
from app.course_generation_readiness import build_generation_readiness_report
from app.course_generation_service import validate_generation_taxonomy_input
from app.course_generation_stage_workflows import (
    compact_module_apply_workflow_reports,
    compact_stage_workflow_report,
    run_course_module_outline_workflow,
    run_course_template_workflow,
    run_module_apply_section_workflow,
    run_module_assembly_workflow,
    run_module_section_plan_workflow,
    run_module_summary_section_workflow,
    run_section_fill_workflow,
)
from app.course_quality_evals import run_course_quality_evals
from app.course_planning_contracts import CourseCurriculum, CourseModulePlan, CourseSectionPlans
from app.curriculum_benchmarks import attach_curriculum_context, compile_curriculum_benchmark_context
from app.source_corpus import compile_generation_source_corpus
from app.course_agent_source_context import build_source_context_index, compact_source_context_for_stage, source_context_index_summary
from app.source_packet_quality_gate import source_packet_quality_gate


def _lesson_sections_for_stage_reports(module: dict) -> list[dict]:
    sections = module.get("sections") if isinstance(module.get("sections"), list) else []
    return [
        section
        for section in sections
        if isinstance(section, dict)
        and str(section.get("pageType") or "learn") == "learn"
        and str(section.get("sectionType") or "lesson") != "summary"
    ]


def _apply_sections_for_stage_reports(module: dict) -> list[dict]:
    sections = module.get("sections") if isinstance(module.get("sections"), list) else []
    return [
        section
        for section in sections
        if isinstance(section, dict)
        and (
            str(section.get("pageType") or "") == "apply"
            or str(section.get("sectionType") or "").lower() in {"assessment", "quiz", "project"}
        )
    ]


def _summary_sections_for_stage_reports(module: dict) -> list[dict]:
    sections = module.get("sections") if isinstance(module.get("sections"), list) else []
    return [
        section
        for section in sections
        if isinstance(section, dict) and str(section.get("sectionType") or "").lower() == "summary"
    ]


def _module_stage_workflow_reports(
    *,
    module_outline: dict,
    generated_module: dict,
    module_number: int,
    source_ids: list[str],
    pacing_label: str,
) -> list[dict]:
    section_plan_report = run_module_section_plan_workflow(
        module_outline,
        fallback_source_ids=source_ids,
        module_number=module_number,
    )
    reports = [compact_stage_workflow_report(section_plan_report)]
    section_plans = section_plan_report["artifacts"]["sectionPlans"]
    lesson_sections = _lesson_sections_for_stage_reports(generated_module)
    for section_plan, generated_section in zip(section_plans, lesson_sections, strict=False):
        reports.append(
            compact_stage_workflow_report(
                run_section_fill_workflow(
                    section_plan,
                    generated_section=generated_section,
                    module_outline=module_outline,
                )
            )
        )
    generated_apply_sections = _apply_sections_for_stage_reports(generated_module)
    apply_report = run_module_apply_section_workflow(
        module_outline,
        lesson_sections,
        generated_section=generated_apply_sections[0] if generated_apply_sections else {},
        module_number=module_number,
        fallback_source_ids=source_ids,
    )
    reports.extend(compact_module_apply_workflow_reports(apply_report))
    generated_summary_sections = _summary_sections_for_stage_reports(generated_module)
    reports.append(
        compact_stage_workflow_report(
            run_module_summary_section_workflow(
                module_outline,
                lesson_sections,
                generated_section=generated_summary_sections[0] if generated_summary_sections else None,
                module_number=module_number,
                fallback_source_ids=source_ids,
                pacing_label=pacing_label,
            )
        )
    )
    reports.append(
        compact_stage_workflow_report(
            run_module_assembly_workflow(
                module_outline,
                generated_module.get("sections") if isinstance(generated_module.get("sections"), list) else [],
                module_number=module_number,
                fallback_source_ids=source_ids,
                pacing_label=pacing_label,
            )
        )
    )
    return reports


def materialize_staged_course(
    *,
    api_key,
    level,
    desired_module_count,
    source_packet,
    category,
    department,
    enforce_contract,
    on_checkpoint,
    on_workflow_status,
    resume_course,
    max_stage_timeout_seconds,
    source_corpus,
    effective_source_urls,
    benchmark_context,
    provider,
    selected_model,
    adapter,
    trace,
    plan_with_model,
    course_template,
    source_records,
    source_ids,
    source_context_index,
    plan_usage,
    plan,
    title,
    pacing_label,
    module_outlines,
    module_planning_source,
    generate_module_bundle,
    emit_workflow_status,
) -> CourseAgentResult:
    resume_modules = _resume_modules_from_course(resume_course, desired_module_count)
    completed_modules: dict[int, dict] = {index: module for index, module in enumerate(resume_modules, start=1)}
    if completed_modules:
        trace["resume"] = {"completedModuleCount": len(completed_modules)}
    modules: list[dict] = [completed_modules[index] for index in sorted(completed_modules)]
    module_usage: list[dict] = []
    _emit_checkpoint(
        on_checkpoint,
        trace=trace,
        partial_course=_partial_course_from_stages(
            plan=plan,
            source_records=source_records,
            modules=modules,
            level=level,
            category=category,
            department=department,
            course_template=course_template,
        ),
    )

    pending_module_outlines = [(index, module_outline) for index, module_outline in enumerate(module_outlines, start=1) if index not in completed_modules]
    if pending_module_outlines:
        emit_workflow_status(
            on_workflow_status,
            stage="module_section_plan_generation",
            trace=trace,
            progress=0.12,
        )
        unplanned = [
            module for _, module in pending_module_outlines
            if module.get("coverageItems") and not module.get("sectionPlanHints")
        ]
        if unplanned:
            section_plans = plan_with_model(
                "course_section_plan",
                _module_section_plan_messages(scope=course_template["scope"], modules=unplanned),
                lambda payload: CourseSectionPlans.model_validate(payload).materialize(unplanned),
            )
            for module in unplanned:
                outlines = section_plans[module["id"]]
                budget = module.get("instructionalBudget") if isinstance(module.get("instructionalBudget"), dict) else None
                if budget and isinstance(budget.get("minutes"), int) and outlines:
                    from app.course_planning_contracts import allocate_instructional_minutes
                    allocated = allocate_instructional_minutes(budget["minutes"], outlines)
                    for outline, minutes in zip(outlines, allocated, strict=True):
                        outline["instructionalBudget"] = {"minutes": minutes, "origin": budget.get("origin", "estimated")}
                module.update({
                    "sectionPlanHints": outlines,
                    "lessonTitles": [outline["title"] for outline in outlines],
                    "targetSectionCount": len(outlines),
                })
            trace["stages"].append({"stage": "course_section_plan", "status": "passed"})
        emit_workflow_status(
            on_workflow_status,
            stage="section_fill_generation",
            trace=trace,
            progress=0.16,
        )
    module_outlines_for_serial = pending_module_outlines
    if len(pending_module_outlines) > 1:
        module_outlines_for_serial = []
        parallelism = min(DEFAULT_MODULE_PARALLELISM, len(pending_module_outlines))
        with ThreadPoolExecutor(max_workers=parallelism) as executor:
            futures = {
                executor.submit(
                    generate_module_bundle,
                    provider=provider,
                    api_key=api_key,
                    adapter=adapter,
                    selected_model=str(selected_model),
                    plan=plan,
                    module_outline=module_outline,
                    module_number=index,
                    source_urls=effective_source_urls,
                    source_ids=source_ids,
                    source_records=source_records,
                    existing_modules=[completed_modules[key] for key in sorted(completed_modules)],
                    level=level,
                    pacing_label=pacing_label,
                    max_stage_timeout_seconds=max_stage_timeout_seconds,
                    source_context_index=source_context_index,
                ): index
                for index, module_outline in pending_module_outlines
            }
            for future in as_completed(futures):
                index = futures[future]
                try:
                    result = future.result()
                except CourseAgentError as exc:
                    for pending in futures:
                        pending.cancel()
                    partial_modules = [completed_modules[key] for key in sorted(completed_modules)]
                    partial_course = _partial_course_from_stages(
                        plan=plan,
                        source_records=source_records,
                        modules=partial_modules,
                        level=level,
                        category=category,
                        department=department,
                        course_template=course_template,
                    )
                    failed_trace = getattr(exc, "trace", {})
                    trace["stages"].extend(failed_trace.get("stages", []) if isinstance(failed_trace, dict) else [])
                    raise CourseAgentError(str(exc), trace={**trace, **_failure_trace_context(exc), "partial_course": partial_course}) from exc

                completed_modules[index] = result["module"]
                module_usage.extend(result["usage"])
                trace["stages"].extend(result["stages"])
                trace["stage_workflows"].extend(
                    _module_stage_workflow_reports(
                        module_outline=module_outlines[index - 1],
                        generated_module=result["module"],
                        module_number=index,
                        source_ids=source_ids,
                        pacing_label=pacing_label,
                    )
                )
                if result["media_logs"]:
                    trace.setdefault("media_logs", []).extend(result["media_logs"])
                modules = [completed_modules[key] for key in sorted(completed_modules)]
                _emit_checkpoint(
                    on_checkpoint,
                    trace=trace,
                    partial_course=_partial_course_from_stages(
                        plan=plan,
                        source_records=source_records,
                        modules=modules,
                        level=level,
                        category=category,
                        department=department,
                        course_template=course_template,
                    ),
                )

    for index, module_outline in module_outlines_for_serial:
        try:
            result = generate_module_bundle(
                provider=provider,
                api_key=api_key,
                adapter=adapter,
                selected_model=str(selected_model),
                plan=plan,
                module_outline=module_outline,
                module_number=index,
                source_urls=effective_source_urls,
                source_ids=source_ids,
                source_records=source_records,
                existing_modules=[completed_modules[key] for key in sorted(completed_modules)],
                level=level,
                pacing_label=pacing_label,
                max_stage_timeout_seconds=max_stage_timeout_seconds,
                source_context_index=source_context_index,
            )
        except CourseAgentError as exc:
            partial_modules = [completed_modules[key] for key in sorted(completed_modules)]
            partial_course = _partial_course_from_stages(
                plan=plan,
                source_records=source_records,
                modules=partial_modules,
                level=level,
                category=category,
                department=department,
                course_template=course_template,
            )
            failed_trace = getattr(exc, "trace", {})
            trace["stages"].extend(failed_trace.get("stages", []) if isinstance(failed_trace, dict) else [])
            raise CourseAgentError(str(exc), trace={**trace, **_failure_trace_context(exc), "partial_course": partial_course}) from exc

        completed_modules[index] = result["module"]
        module_usage.extend(result["usage"])
        trace["stages"].extend(result["stages"])
        trace["stage_workflows"].extend(
            _module_stage_workflow_reports(
                module_outline=module_outline,
                generated_module=result["module"],
                module_number=index,
                source_ids=source_ids,
                pacing_label=pacing_label,
            )
        )
        if result["media_logs"]:
            trace.setdefault("media_logs", []).extend(result["media_logs"])
        modules = [completed_modules[key] for key in sorted(completed_modules)]
        _emit_checkpoint(
            on_checkpoint,
            trace=trace,
            partial_course=_partial_course_from_stages(
                plan=plan,
                source_records=source_records,
                modules=modules,
                level=level,
                category=category,
                department=department,
                course_template=course_template,
            ),
        )

    resolved_department = str(department or plan.get("department") or "").strip()
    course_payload = {
        "title": title,
        "shortDescription": str(plan.get("shortDescription") or f"A structured Lycium course for {title}."),
        "difficultyLevel": str(plan.get("difficultyLevel") or level or "undergrad"),
        "category": str(category or plan.get("category") or "interdisciplinary-studies"),
        "tags": plan.get("tags") if isinstance(plan.get("tags"), list) else [],
        "learningTypes": [],
        "orderMandatory": False,
        "sourceIds": source_ids,
        "sourceRecords": source_records,
        "metadata": {
            "pacingLabel": pacing_label,
            "contentComposition": "independent-artifacts-v1",
            "contentComposition": "independent-artifacts-v1",
            "scope": plan.get("scope") if isinstance(plan.get("scope"), dict) else {},
            "generationPlan": {
                "status": ["scope_drafted", "modules_drafted"],
                "mode": "staged-llm-agent",
                "moduleOutlines": module_outlines,
                "planningSource": module_planning_source,
            },
            "sourceCorpusSynthesis": source_corpus.synthesis,
        },
        "modules": modules,
    }
    if isinstance(course_template, dict):
        course_payload["metadata"]["courseTemplate"] = course_template
    if source_corpus.input_artifacts:
        course_payload["metadata"]["inputArtifacts"] = source_corpus.input_artifacts
    if isinstance(plan.get("sourceOutline"), dict):
        course_payload["metadata"]["courseBuildOutline"] = plan["sourceOutline"]
    if resolved_department:
        course_payload["department"] = resolved_department
    course = attach_curriculum_context(normalize_course(course_payload), benchmark_context)
    generation_readiness = build_generation_readiness_report(
        source_urls=effective_source_urls,
        input_artifacts=source_corpus.input_artifacts,
        source_packet=source_packet,
        source_corpus_synthesis=source_corpus.synthesis,
    )
    metadata = dict(course.get("metadata") if isinstance(course.get("metadata"), dict) else {})
    metadata["generationReadiness"] = generation_readiness
    if not bool(generation_readiness.get("ready")):
        metadata["status"] = "needs_sources"
        course["status"] = "needs_sources"
    course["metadata"] = metadata
    quality_evals = run_course_quality_evals(course)
    validation_errors = validate_course_contract(course)
    if validation_errors and enforce_contract:
        raise CourseAgentError(
            "Generated course failed contract validation: " + "; ".join(validation_errors[:12]),
            trace={
                **trace,
                "generation_readiness": generation_readiness,
                "quality_evals": quality_evals,
                "partial_course": course,
            },
        )

    return CourseAgentResult(
        course=course,
        trace={
            **trace,
            "generation_readiness": generation_readiness,
            "quality_evals": quality_evals,
            "validation": {"status": "failed" if validation_errors else "passed", "errors": validation_errors},
            "usage": {"plan": plan_usage, "modules": module_usage},
        },
    )
