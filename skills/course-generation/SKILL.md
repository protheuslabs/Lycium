---
name: course-generation
description: Build, revise, or review Lycium course JSON and course-generation behavior. Use when an agent is asked to create a course, convert source material into a course, add course-generation rules, review course structure, wire course data into the Lycium catalog, or enforce source records and assessment-only quiz sections.
---

# Lycium Course Generation Agent Skill

Use this skill to make Lycium courses that are teachable, source-backed, and renderer-compatible.

## Workflow

1. Read the existing course shape before editing:
   - `apps/lycium-web/src/courseData/*.json`
   - `apps/lycium-web/src/App.tsx`
   - `apps/lycium-web/src/components/ContentView/ContentView.tsx`
2. Load `references/lycium-course-rules.md` before authoring or reviewing course JSON.
   For college-level generation or quality review, use [course and program teaching quality acceptance](../../docs/course-generation-quality-acceptance.md). Trace required outcomes from the curriculum plan to instruction, practice, and assessment.
   For slideshow instruction, use the [presentation generation skill](../presentation-generation/SKILL.md) and review the learner experience against the [lecture quality standard](../../docs/course-production/lecture-quality-standard.md).
3. When the request is larger than one course, model the curriculum as a program:
   - use `Program` for the complete pathway or credential-like outcome
   - use `RequirementGroup` for learner-facing clusters, tracks, foundations, electives, capstones, bridge work, or remediation
   - use explicit requirements instead of a flat course list
   - keep prerequisite correctness in a dependency graph, not only the display tree
   - prefer benchmark-derived requirements over topic-prompt outlines when catalogs, syllabi, certification outlines, or employer profiles are available
   - record requirement origins so generated paths can explain why a requirement exists
   - validate missing course, assessment, project, or competency references before publishing program data
   - separate passive curriculum planning from active course materialization
   - passive generation plans, organizes, links, or proposes curriculum through program contracts, cluster plans, course wrappers, source requests, fit evidence, and review candidates
   - active generation materializes source-backed course content through source-packet outlines, module and section planning, section fill, module Apply generation, module summary generation, module assembly, active batches, quality reports, and review promotion
   - separate program generation, cluster generation, course-wrapper generation, and active course-content generation
   - generate and test a `program-brief-v1` artifact before program requirements; the brief should capture goal, title, type, field, level, audience, outcome, description, learning outcomes, broad groups, evidence mode, and assumptions without materializing course IDs or wrappers
   - infer/generate clusters from orphaned courses only when there are at least 3 related courses; treat 4+ related courses as the recommended threshold
   - infer/generate programs from orphaned clusters only when there are at least 2 related clusters; treat 3+ related clusters as the recommended threshold
   - cluster generation should search existing courses and inspect internal fit evidence such as module titles, section titles, concept cards, tags, and descriptions before linking an existing course
   - cluster generation should emit inspectable `cluster-plan-v1` artifacts and a `cluster-quality-report-v1` before course wrappers are created; cluster plans should include purpose, outcomes, dependency profile, required concepts, assembly readiness, and abstract `cluster-course-kind-v1` records without creating wrappers, build tasks, modules, sections, or learner-facing content
   - missing or uncertain courses should become course wrappers with source needs and generation prompts rather than hollow full courses
   - course-wrapper generation should emit a `course-wrapper-quality-report-v1`; wrapper rows should have source requests, active-generation plans, course-build tasks, prerequisite metadata, placeholder policy, and no modules, sections, or learner-facing content
   - course template generation should be the first active course-content workflow; it should emit a `course-template-v1` artifact and `course-template-quality-report-v1` with resolved title, short description, scope, learning outcomes, source packet/source ID handoff, and course coverage checklist before module planning, without creating modules, sections, build tasks, or learner-facing content
   - course template generation must define required concepts and learning outcomes early, then hand them down through the coverage checklist; avoid deriving the course skeleton from generic prompt words when source packets, benchmarks, document maps, TOCs, or stronger concept handoffs exist
   - resolve one course's scope before assigning modules or sections; preserve requested credits and study time, estimate missing values with labeled assumptions, and distinguish confirmed prerequisite coverage from assumptions when using neighboring course context
   - the template emits required concepts, expected depth, and observable outcomes, not lesson hints; module planning groups coverage, then section planning allocates the required concepts to concrete section outlines
   - course module outline generation should emit a `course-module-outline-quality-report-v1`; source-packet module outlines should validate source-packet usability, module titles, module objectives, module concept keywords, module source IDs, duplicate module titles, target section counts, and no learner-facing lesson content
   - broad module labels are acceptable only when they carry concrete assigned coverage items and `coverageMustTeach`; unsupported broad one-word labels should remain review warnings
   - fallback or under-sourced course planning should create a `course-coverage-checklist-v1` required-topic inventory before module planning; module planning should assign every required coverage item to a module, and section planning should carry assigned coverage item IDs plus `coverageMustTeach` into hidden section handoff metadata before section fill
   - module section planning should be a separate workflow from module outline generation and section fill; it expands one module outline into section-plan records and adds empty section shells to the course/module structure with titles, planning-only descriptions, objectives, concept keywords, candidate source IDs in metadata, and empty `content` arrays
   - section objectives must preserve the measurable actions, conditions, and precision requirements from their parent outcomes, not just include the assigned concept labels
   - section fill should be the only active workflow that replaces planned empty section shells with learner-facing content blocks
   - section fill should preserve source IDs only for sources the generated section actually uses; do not auto-attach full planned, module, or course source lists just because they were available
   - course, module, and section content-fill runs should be thin orchestrators over section fill; they may loop planned sections, save progress, add Apply artifacts and optional summary artifacts after instruction is filled, and support scoped retries, but should not bypass section fill with a separate content writer
   - module Apply generation should remain a separate workflow after instruction and before assembly; it orchestrates assessment planning, supported direct Assessment V1 composition, existing quiz/project routes, and final validation rather than adding a competing content writer
   - assessment planning should inspect filled lesson content plus course/module requirements to decide whether the Apply section should be a quiz/test or project unless a requirement specifies the assessment type; ordinary module checks may default to quizzes, while capstone/lab/design/project/final-style modules may route to projects or larger checks
   - assessment plans should record assessment kind, scale, coverage scope, minimum content coverage ratio, target section IDs, target concept IDs, target coverage item IDs, and inherited quiz/project specs before routed generation starts; default minimum content coverage is 70% for both quizzes/tests and projects
   - independent Assessment V1 generation may combine only supported quiz, generated, multipart, atom, response, reader, and video tasks when they fit the objective. Assess taught ideas, avoid generic meta-prompts, and follow the assessment plan rather than a universal question quota. Do not claim project grading unsupported by the document format.
   - project generation should inherit coverage requirements from the assessment plan and include instructions, required evidence, rubric criteria, one canonical submission type, project spec metadata, and grader workflow metadata
   - Apply sections should omit section/block source IDs so they do not render a source footer, and empty assessment payloads should fail instead of being hidden in module assembly
   - optional module summary generation may follow section fill when it serves the learning sequence; any summary belongs inside a Slideshow or Assessment artifact, not as course-level concept-card blocks
   - hand passive workflows to active workflows through explicit artifacts such as course wrappers, source requests, source packets, `metadata.activeGenerationPlan`, `metadata.courseBuildOutline`, and course build tasks
   - use active generation for large paths: generate bottom-level prerequisite course wrappers first, then generate course modules or sections in small batches as needed
4. Determine course scope before writing lesson content:
   - learner level
   - prerequisites
   - target outcome
   - expected duration and depth
   - exclusions
   - assessment expectations
   - course short description for catalog cards
   - course type or purpose, such as academic course, practical training course, exam prep, self-study pathway, or program component
   - learning method profile, such as project-first, text-heavy, video-supported, flashcard-supported, tutor-guided, or assessment-heavy
   - generation input artifacts, including URLs, uploaded documents, PDFs, slide decks, notes, transcripts, media, source packets, or connector-provided source refs
   - any native Lycium primitive used for file reading, extraction, retrieval, tutoring, or grading must stay adapter-shaped and replaceable by Infring OS or other Protheus ecosystem primitives
5. Plan the course hierarchy before drafting content:
   - start with 10-20 modules for a full course and adjust to the required outcomes, workload, and user scope
   - choose exactly one learner-facing pacing label, `Module` or `Week`, record it in `metadata.pacingLabel`, and use it consistently in module and progress-facing titles
   - 4-15 units per module/week by default
   - sub-units for individual ideas inside each unit
6. Use the JSON as a progress ledger:
   - record scope in `metadata.scope`
   - record a concise renderer-facing course summary in top-level `shortDescription`
   - record the university-style college in top-level `category`, then select top-level `department` only from the departments nested under that selected category
   - record college catalog parity references in top-level `courseEquivalencies` when applicable
   - record course prerequisites in top-level `prerequisites` when applicable
   - record planned/wrapper course prerequisite IDs in `metadata.prerequisiteCourseIds`
   - record benchmark-derived requirements and their origins in program/course metadata when applicable
   - record course purpose in `metadata.courseType` when known
   - record learning method preferences in `metadata.learningMethod` when known
   - record generation inputs in `metadata.inputArtifacts` when documents, media, source packets, or connector refs are used
   - record benchmark evidence in `metadata.curriculumBenchmarks`, `metadata.requirementOrigins`, `metadata.courseParityProfile`, and `metadata.sourceSlots` when applicable
   - record module, unit, idea, and source planning in `metadata.generationPlan`
   - record active generation state in `metadata.activeGenerationPlan` when a course is only partially materialized or should be generated in module batches
   - record wrapper lineage in `metadata.courseWrapper` when a catalog entry was created as a program or cluster course shell
   - preserve generated section planning evidence in `sections[].metadata.generationOutline` when content is created from source-packet, benchmark, coverage-checklist, or staged outline inputs
   - preserve `metadata.courseHealth` when backend review, generation, or source diagnostics have produced a course-health summary
   - record estimated learning time at the most specific reliable level available: prefer section-level `estimatedMinutes`, then course-level `estimatedMinutes` or `estimatedHours`, then requirement, cluster, and program `estimatedHours`
   - treat parent-level time estimates as authored fallbacks; when every child has an estimate, roll parent time up from children instead of manually duplicating totals
   - update progress markers as the plan becomes content
   - align progress markers with the backend gate names in `services/lycium-api/app/course_generation_gates.py`: `intake`, `source_corpus_preflight`, `benchmark_intake`, `requirement_extraction`, `commonality_analysis`, `source_analysis`, `source_enrichment`, `classification`, `scope`, `module_structure`, `section_structure`, `content_draft`, `assessment`, `projects`, `media`, `summary`, `validation`, `quality_eval`, and `review_publish`
   - inspect `quality_report.evals` after backend LLM generation experiments to tune prompts, source coverage, and course structure before review or publish
7. Compose new courses with independent educational artifacts.
   - Course section content is a structural wrapper only: it may reference a versioned Slideshow artifact from a Learn section or an Assessment V1 artifact from an Apply section.
   - Put all learner-facing instruction, equations, examples, diagrams, practice, task directions, and assessment questions inside their owning Slideshow or Assessment documents. Do not generate loose text, concept cards, quiz blocks, or direct tool activities in new course sections.
   - Keep learning objectives, concept definitions, competency identifiers, prerequisites, coverage relationships, and source provenance as structured non-rendering metadata for planning, retrieval, and alignment.
   - Legacy course blocks remain readable. Do not use them as output for newly generated V1 course content.
   - Working document snapshots may be passed transiently during generation. Persist them as independent versioned artifacts before course publication and store stable artifact IDs and revisions in the course.
   - Delegate slide composition to `skills/presentation-generation/SKILL.md` and Assessment V1 task authoring to `skills/assessment-generation/SKILL.md`. Keep this course skill focused on curriculum, sequencing, evidence, coverage, delegation, and course-level quality; do not duplicate the artifact-specific authoring instructions.
8. Select instructional formats and visualizations by educational fit.
   - Use the renderer-backed content-format catalog as the authoritative list for course wrapper outputs. It currently permits only independent Slideshow and Assessment references.
   - Choose native educational applications based on the objective and actual supported capability, without subject-specific workflow branches or format quotas. For a domain-specific visualization, prefer the corresponding validated native document and renderer/export over a generic approximation. Preserve the originating structured document and configuration. Use a clean static rendering when supported or an interactive iframe when interaction helps learning; generic slide shapes remain suitable for conceptual diagrams and unsupported visualization types. Lecture playback presents authored demonstrations passively as virtual video; do not make learner manipulation of embedded tools a lecture quality requirement. Put learner experimentation in assignments, practical exercises, or standalone Studios.
   - Use the [demonstration capability index](../../docs/course-production/demonstration-capabilities.md) as the source of verified native app limits and authoring contracts; do not claim an operation outside that index.
   - Slide notes are the substantive, source-grounded spoken teaching script and learner transcript. Explain reasoning, terminology, examples, misconceptions, and relationships. Notes must complement visible slide content, not repeat it. Do not use brief presenter reminders, arbitrary word counts, or filler.
9. Generate independent Assessments from actual instruction.
   - Stage 3 should receive the actual preceding slides and scripts, assigned readings, worked examples, prerequisites, objectives, and prior assignments. Retrieve more relevant Library passages when the current source packet is insufficient; do not assess unsupported material.
   - Plan reading, practical, written, and knowledge-check assignments as independent sections with separate completion state. Ordinary Assessment artifacts contain one activity type; the generation workflow splits heterogeneous task groups. Preserve mixed task types only for explicitly justified integrated assessments.
   - Use only implemented Assessment task types and validation. Distinguish self-study scores from independently verified academic grades.
10. Preserve concept and summary information as metadata.
   - Do not require standalone concept-card blocks or article-style course content. Keep competency and objective mappings available for generation, search, and assessment alignment.
   - Module summaries are optional. When useful, place the summary inside a Slideshow or Assessment artifact.
11. Validate deterministic composition rules.
   - Newly generated course section content must contain only a Slideshow or Assessment V1 artifact reference of the matching section type. The backend validator rejects loose learner-facing blocks for new artifact-only courses; legacy courses remain compatible.
   - Ensure every artifact reference resolves to an immutable persisted revision before publication, every source identifier resolves, and assessment coverage maps to content actually taught.

12. Record all sources centrally and reference them from the course:
   - add source records to `apps/lycium-web/src/courseData/sourceRecords/`
   - use `sourceIds` at course/module scope for available source catalogs, and at section/block scope only for sources actually used in that section or block
   - when uploaded files, PDFs, source packets, or other input artifacts are used during generation, create course-level source records for them with file/citation metadata such as filename, MIME type, source document URL, source ref, extractor/reader provenance, and citation data when available; do not store full extracted source text inside the source record
   - when many sources are submitted, run source corpus preflight and use only included sources as course evidence unless a reviewer restores an excluded source
   - when source packets are available, prefer `source-packet-v1` evidence over loose URL lists so generation uses imported snapshots, source decisions, and evidence refs
   - during source enrichment, query Source Index search (`source-index-search-v1`) for missing concepts, replacement sources, benchmark evidence, and media candidates before asking the user for more sources
   - when a new source is submitted, use source-fit analysis against abstract course/program/concept descriptors to create review candidates; do not auto-attach the source to course sections
   - record source corpus evidence in `metadata.sourceCorpusSynthesis` when applicable
   - for prompt-only requests, fill lessons from established disciplinary knowledge and provide examples and practice without inventing citations; keep the completed draft marked `needs_sources` pending evidence review
   - when explicitly supplied sources fall below policy, preserve the source-gap draft with coherent modules and empty planned section shells; let section fill be the only workflow that writes learner-facing lesson content
   - never repeat one source-gap placeholder as the body of every section, and never include workflow state such as `needs_sources` or `source gap` in learner-facing course, module, or section titles
   - preserve `metadata.generationReadiness` on source-ready generated courses and `needs_sources` drafts; a complete prompt-only draft still carries the non-ready report and is not source-verified
   - use `metadata.generationReadiness.sourceStrength` (`source-strength-v1`) as the readiness primitive; source count is not the readiness decision, and one comprehensive textbook, extracted file, or source packet can be enough when it covers the required concepts with strong depth, relevance, authority, and extractability
   - map sources to required concepts before writing learner-facing sections; a source can support many concepts, but required concepts should have at least one accepted source mapping
   - when uploaded files or long source documents are used, pass bounded, stage-relevant excerpts into lesson, quiz, media, and summary prompts; do not dump full extracted documents into every model call
   - scope `sourceIds` locally while numbering citations globally: course-level `sourceIds` are the full accepted inventory, module `sourceIds` support that module, and section/block `sourceIds` should be present only for sources actually used by that section or block
   - Apply/assessment sections assess the course content itself and should not include section/block `sourceIds` or render source footers
   - citations belong inside referenced artifacts and must resolve to the course-wide source index and stable source locations
   - for embedded videos, prefer source-record `embedUrl`; do not duplicate untracked raw video URLs in course blocks
   - bounded video activities belong in Assessment V1 `video` tasks with verified source URLs and time ranges; keep viewing ungraded and do not emit standalone video blocks in new course sections
   - for required concepts, prefer source slots with a primary source, fallback sources, and a replacement policy
13. If adding a local course, import it in `App.tsx` and add a `local-*` course entry.
14. Validate structure and coherence before finishing.
15. Treat validation as a catalog gate:
   - generated courses must not enter the catalog until structural validation passes
   - sparse-source drafts may appear as incomplete `needs_sources` artifacts, remain openable, and show source notices at the section level; source readiness gates review and publication rather than outline generation or course access
   - copy readiness evidence into `generation_trace.generation_readiness` whenever backend generation or source-gap resume is involved so review, observability, and eval tools can explain the source-readiness decision
   - every referenced `sourceId` must resolve to a central or course-level source record
   - every section citation must point to a source that supports at least one concept taught or assessed in that section
   - citations inside Slideshow or Assessment artifacts must resolve to a course-wide source record and a stable source location
   - validation failures should be reported as generation errors, not silently repaired after rendering
16. Treat publication as a separate lifecycle gate:
   - generated snapshots should start as reviewable artifacts, not automatically trusted catalog entries
   - create or preserve `generation_trace.quality_report` when backend generation is involved
   - use `generation_trace.quality_report.evals` to judge structure, instructional substance, assessment quality, concepts, source grounding, media, and specificity
   - media/video generation is best-effort: log skipped or failed media stages in generation trace, but do not fail an otherwise valid course solely because video discovery failed
   - keep only a small ring buffer of full course-generation job logs so recent runs are inspectable without creating unbounded local churn
   - publish only after the quality report passes or a reviewer explicitly records a force-publish reason
   - locked sections should be represented in review metadata rather than by mutating lesson content
17. Treat tutor, grader, and analytics support as explicit workflows:
   - tutor workflows should be grounded in the active course, current section, source records, source packets, curriculum benchmarks, learner progress, and explicitly allowed context
   - grader workflows should grade project or submission artifacts against a structured rubric, previous course material, expected outcomes, and supporting sources
   - analytics policy should distinguish private learner data, owner-visible aggregate metrics, public popularity metrics, and unique-view counting
   - course ownership metadata should support attribution, canonical drafts, forks, creator profiles, and owner-configured analytics permissions
18. Feed course-health records after learner use:
   - combine learner ratings, feedback notes, source suggestions, quality evals, validation issues, and reviewer actions into course health
   - keep health data separate from course JSON
   - store feedback magnitude as a numeric 1-3 signal; emoji are presentation only
   - use `unknown`, `healthy`, `watch`, and `needs_review` as the coarse status language
   - treat `needs_review` as a revision trigger before publishing or republishing
   - treat suggested sources as review candidates before promoting them into central source records

## Validation

Run a JSON integrity check for authored course files. For web app changes, run:

```bash
corepack pnpm --filter @lycium/web build
```

For backend course generator changes, run focused API tests when practical:

```bash
cd services/lycium-api && pytest tests/test_api_end_to_end.py -q
```

## Rule Updates

When the user adds a new course-generation rule:

1. Add the rule to this skill/reference if it affects future agent behavior.
2. Add or update the repo policy in `COURSE_GENERATION_RULES.md`.
3. If the backend generator is affected, update `services/lycium-api/app/generation.py`.
4. If existing local courses violate the rule, migrate them.

For the built-in generation form, add the official catalog course URL from the Academic Directory to include its curriculum evidence and mapping status. To supply bounded Library evidence, add a same-origin Library URL with `book` and `q` query parameters, plus `edition` when pinning an edition. Use focused concept queries for each part of the course, including later chapters. Record missing evidence separately from inferred scope.
