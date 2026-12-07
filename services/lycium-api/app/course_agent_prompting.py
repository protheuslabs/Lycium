
from __future__ import annotations

import json
from pathlib import Path

from app.course_planning_contracts import CourseCurriculum, CourseModulePlan, CourseSectionPlans
from app.course_content_formats import available_content_formats
from app.course_taxonomy import COURSE_TAXONOMY

CONTRACT_PATH = Path(__file__).resolve().parents[3] / "COURSE_AGENT_CONTRACT.md"


def load_behavioral_contract(workflow: str | None = None) -> str:
    formats = json.dumps(available_content_formats(workflow), ensure_ascii=False, separators=(",", ":"))
    return CONTRACT_PATH.read_text(encoding="utf-8") + "\n\nAvailable content formats:\n" + formats


def _llm_messages(
    *,
    prompt: str,
    level: str | None,
    language: str,
    desired_module_count: int,
    expected_duration_minutes: int,
    source_policy: str,
    category: str | None = None,
    department: str | None = None,
    source_urls: list[str] | None = None,
    benchmark_context: dict | None = None,
) -> list[dict[str, str]]:
    user_contract = {
        "prompt": prompt,
        "level": level,
        "language": language,
        "category": category,
        "department": department,
        "desired_module_count": desired_module_count,
        "expected_duration_minutes": expected_duration_minutes,
        "source_policy": source_policy,
        "source_urls": source_urls or [],
        "curriculum_benchmark_context": benchmark_context or {},
        "curriculum_benchmark_rule": (
            "Use curriculum_benchmark_context as the requirement skeleton when present. "
            "Required topics must appear in module objectives, assessment alignment metadata, and source mappings. "
            "Optional topics may be enrichment, alternate paths, or later modules."
        ),
        "course_short_description": "Return a top-level shortDescription: one concise sentence for catalog cards.",
        "classification_rule": (
            "If category and department are provided, preserve them exactly as top-level course.category and course.department. "
            "If they are not provided, classify by the course's primary learning domain, learner purpose, and program role. "
            "Always choose the college/category first, then choose a department contained inside that category. "
            "Do not mechanically copy courseEquivalencies[].department into top-level category or department."
        ),
        "course_shape": "Lycium course wrapper with curriculum hierarchy, learning objectives, source records, and versioned references to independent Slideshow and Assessment artifacts; legacy learn/apply blocks remain readable.",
        "critical_renderer_rules": [
            "Every section.content MUST be an array of block objects, never a plain string.",
            "For newly generated V1 courses, use only independent Slideshow and Assessment V1 artifacts as learner-facing content. The course wrapper contains structure, section titles, objectives and competency metadata, progress, and source references; never put prose, equations, examples, concept cards, diagrams, quizzes, or tools directly into course section content. Legacy documents remain readable.",
            "For Learn sections, place all substantive teaching in Slideshow. Slide notes are the substantive, source-grounded teaching script and canonical transcript, not captions or short presenter reminders. Explain reasoning, terminology, examples, misconceptions, and relationships; notes and visible slide content must complement one another without arbitrary length targets or filler. When technically necessary, preserve academic notation in sentence text and use optional spokenText or captionText overrides rather than rewriting the canonical script. Do not claim unverified narration timing.",
            "A section-fill stage may author a complete version-1 presentationDocument working snapshot. At publication, Lycium persists it as an independently versioned Slideshow artifact and the course wrapper stores only presentationRef plus presentationVersion. Reuse a verified published reference when one is supplied.",
            "Within slide objects, use only application identifiers registered in the supplied demonstration capability registry, with its validated native document/configuration and explicit interaction/assistance permissions. Particle Studio accepts a validated particleDocument; sentence operations, when supported by that tool, must use only its documented commands. Do not embed Slideshow recursively, include executable code, or imply grading or durable app-state persistence.",
            "Choose an instructional application based on the learning objective and actual supported capabilities, without subject-specific branching or format quotas. For a domain-specific visualization, prefer the relevant native educational application's validated structured document and render/export capability over a hand-drawn approximation. Preserve that source document; use a clean static export when supported or an iframe embed when interaction adds value. Generic slide shapes remain appropriate for conceptual illustrations and unsupported visualizations.",
            "Do not imply narration, synchronized captions, video timelines, or progressive Blackboard playback unless the available renderer explicitly supports them.",
            "Store concept definitions, competency IDs, prerequisite relationships, objective mappings, and source provenance as non-rendering metadata for planning, retrieval, and assessment alignment. Do not require concept-card blocks in the course wrapper.",
            "Assignments and mastery evidence belong in independent Assessment V1 documents referenced by assessmentRef and assessmentVersion. Assessment task formats and grading rules are defined by the Assessment contract, not course section blocks.",
            "A module summary is optional; when useful, deliver it inside an independent Slideshow or Assessment artifact rather than as loose course text.",
        ],
        "minimal_section_example": {
            "id": "module-1-section-1",
            "title": "Focused lesson title",
            "pageType": "learn",
            "sectionType": "lesson",
            "sourceIds": ["source-1"],
            "learningObjectives": ["Measurable objective retained as non-rendering alignment metadata."],
            "content": [
                {"type": "slideshow", "title": "Focused instruction", "presentationRef": "published-presentation-id", "presentationVersion": 1},
            ],
        },
    }

    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract()}\n\n"
                "Return only one valid JSON object. Do not wrap it in markdown. "
                "Plan sections to match curriculum scope. Use Learn sections for referenced Slideshow artifacts and Apply sections for referenced Assessment V1 artifacts. Add a summary artifact only when it serves the learning sequence; do not impose section, quiz, or summary quotas. "
                "If section.content is a string instead of an array of typed block objects, the output fails."
            ),
        },
        {"role": "user", "content": json.dumps(user_contract, indent=2)},
    ]


def _source_ids_for_input(source_urls: list[str] | None) -> list[str]:
    return [f"input-source-{index}" for index, _ in enumerate(source_urls or [], start=1)]


def _course_curriculum_messages(
    *,
    request: dict,
    evidence: dict | None,
    source_topics: list[dict],
    benchmark_topics: list[str],
    library_structures: dict | None = None,
) -> list[dict[str, str]]:
    return _planning_messages(
        "Plan the scope and required coverage of one course. Resolve its role, learner, entry prerequisites, "
        "and main capability. For an ambiguous title, plan one coherent course unless the request or a "
        "supplied benchmark calls for a sequence. State which scope you chose and what belongs in a follow-on. "
        "Use supplied curriculum context to distinguish what prerequisites already teach from what this course "
        "must teach and what later courses own. Mark unconfirmed prerequisite coverage as an assumption.\n"
        "Preserve explicitly supplied study time, credits, and credit system, including constraints stated in "
        "the request text. Null or missing values are not constraints. Estimate the missing workload including "
        "instruction, independent study, practice, and assessment. Label what was requested versus estimated, "
        "and name the credit convention if proposing credits. Do not imply awarded credit. Report conflicts "
        "instead of silently changing requirements.\n"
        "Inventory the essential concepts, methods, and skills in prerequisite order. For each topic name "
        "specific mustTeach concepts, the expected depth, and a concrete observable outcome. Include practical "
        "and analytical methods where essential. Use supplied benchmarks and document structure as evidence; "
        "when absent, use disciplinary knowledge without inventing benchmarks. Reference source IDs only "
        "when the supplied evidence supports the topic.\n"
        "Check each outcome against its mustTeach list and expected depth. Make every required skill "
        "demonstrable through an observable learner action. Specify the conditions, precision, or evidence "
        "of success when those affect what counts as mastery. Combine related actions when useful, but do "
        "not promise a capability beyond the linked coverage or the course's scope. Check universal or exact "
        "claims against counterexamples. Restrict the inputs, state where the skill applies, or require an "
        "approximation when a general exact result is not realistic.\n"
        "Check for missing foundations and time for practice. List major deferred topics with reasons, and "
        "flag uncertainty. Give a resolved title and concise catalog description. Do not plan modules, "
        "sections, lesson titles, or assessments. Return only JSON matching the supplied schema.",
        {
            **request,
            "benchmark_topics": benchmark_topics,
            "document_topics": source_topics,
            "source_evidence": evidence,
            "published_library_structure": library_structures or {"status": "not supplied", "publications": []},
            "response_schema": CourseCurriculum.model_json_schema(),
        },
    )


def _planning_messages(instructions: str, payload: dict) -> list[dict[str, str]]:
    return [
        {"role": "system", "content": instructions},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False, separators=(",", ":"))},
    ]


def _staged_plan_messages(
    *,
    prompt: str,
    level: str | None,
    language: str,
    desired_module_count: int,
    expected_duration_minutes: int | None,
    source_policy: str,
    category: str | None,
    department: str | None,
    course_template: dict,
    instructional_duration_minutes: int | None = None,
    library_structures: dict | None = None,
) -> list[dict[str, str]]:
    topics = course_template["courseCoverageChecklist"]["requiredItems"]
    return _planning_messages(
        "Sequence the approved coverage into modules within the module limit and the resolved workload in scope. "
        "Preserve the resolved interpretation, prerequisites, exclusions, and depth. "
        "Give each module a specific title, measurable learningObjectives and 3-8 concrete conceptKeywords. "
        "Assign every supplied coverage ID exactly once to the module that teaches it. Group related topics "
        "by prerequisites. Copy IDs exactly. Do not plan individual sections. "
        "Use only available source IDs that support the module. Choose category and department IDs from "
        "the supplied taxonomy and honor any explicitly requested classification. Use Module consistently "
        "in numbered titles. Return only the JSON module plan. Lesson planning is a later stage.",
        {
            "prompt": prompt,
            "level": level,
            "language": language,
            "desired_module_count": desired_module_count,
            "expected_duration_minutes": expected_duration_minutes,
            "instructional_duration_minutes": instructional_duration_minutes,
            "source_policy": source_policy,
            "category": category,
            "department": department,
            "taxonomy": {
                key: sorted(departments) for key, departments in COURSE_TAXONOMY.items()
                if not category or category == key
            },
            "title": course_template["title"],
            "scope": course_template["scope"],
            "published_library_structure": library_structures or {"status": "not supplied", "publications": []},
            "available_source_ids": course_template["sourceIds"],
            "required_topics": [
                {
                    key: item[key] for key in ("id", "title", "description", "depth", "mustTeach", "sourceIds") if key in item
                }
                for item in topics
            ],
            "response_schema": CourseModulePlan.model_json_schema(),
        },
    )


def _module_section_plan_messages(*, scope: dict, modules: list[dict]) -> list[dict[str, str]]:
    return _planning_messages(
        "Plan teaching sections for each supplied module ID. Split each module's required concepts into coherent sections in "
        "prerequisite order. Give each section a specific title and a measurable objective at the assigned "
        "depth. Copy the assigned coverage IDs and mustTeach terms exactly from the supplied coverage. "
        "Together the sections must cover every term of every assigned topic. "
        "Preserve every measurable action, condition, and precision requirement from the parent module "
        "objectives and assigned topic outcomes across the section objectives. Including a concept label "
        "does not preserve the skill. Before returning, compare the section objectives with each parent "
        "outcome and correct omissions without increasing the promised depth. "
        "Choose section boundaries for learnability, not one section per coverage item. Split a topic when "
        "its prerequisite ideas, procedures, or applications need separate explanation and practice. "
        "Preserve the parent skills across focused sections rather than combining them into one long objective. "
        "Select instructionalMethods that help learners achieve each objective, such as explanation, reading, diagram, worked example, or guided practice. "
        "Use only supplied Library contentNodeId values in librarySectionIds, selecting the most relevant assigned reading sections for this lesson. "
        "Choose methods for educational value without quotas. Tool and presentation methods require supported configurations and available artifacts at section fill. "
        "Use no more than six sections per module. "
        "Do not write lesson content, assessments, or summaries. Return only JSON matching the supplied schema.",
        {
            "scope": scope,
            "modules": [
                {key: module[key] for key in ("id", "title", "learningObjectives", "coverageItems") if key in module}
                for module in modules
            ],
            "response_schema": CourseSectionPlans.model_json_schema(),
        },
    )
