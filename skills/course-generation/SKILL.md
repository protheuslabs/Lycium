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
   - course, module, and section content-fill runs should be thin orchestrators over section fill; they may loop planned sections, save progress, add module Apply/Summary artifacts after lessons are filled, and support scoped retries, but should not bypass section fill with a separate content writer
   - module Apply generation should remain a separate workflow after instruction and before assembly; it orchestrates assessment planning, supported direct Assessment V1 composition, existing quiz/project routes, and final validation rather than adding a competing content writer
   - assessment planning should inspect filled lesson content plus course/module requirements to decide whether the Apply section should be a quiz/test or project unless a requirement specifies the assessment type; ordinary module checks may default to quizzes, while capstone/lab/design/project/final-style modules may route to projects or larger checks
   - assessment plans should record assessment kind, scale, coverage scope, minimum content coverage ratio, target section IDs, target concept IDs, target coverage item IDs, and inherited quiz/project specs before routed generation starts; default minimum content coverage is 70% for both quizzes/tests and projects
   - quiz/test generation and project generation retain separate validation rules; independent Assessment V1 generation may combine only supported quiz, atom, response, reader, and video tasks when they fit the objective. Quizzes must test taught ideas and avoid generic meta-prompts; ordinary module banks target 10 questions, while concise formative checks may be smaller. Project work continues through its established sub-workflow.
   - project generation should inherit coverage requirements from the assessment plan and include instructions, required evidence, rubric criteria, one canonical submission type, project spec metadata, and grader workflow metadata
   - Apply sections should omit section/block source IDs so they do not render a source footer, and empty assessment payloads should fail instead of being hidden in module assembly
   - module summary generation should be a separate workflow after section fill and before module assembly; it creates or validates concept-card inventories from filled Learn sections, preserves `sourceSectionId`, and copies only source IDs already present on summarized concepts or lesson sections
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
   - choose exactly one learner-facing pacing label, `Module` or `Week`, record it in `metadata.pacingLabel`, and use it consistently in module titles, summary titles, and summary concept-card titles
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
7. Build or revise the course around modules and sections, not a single long page.
   - write learner-facing instruction directly in the course, not prompts or directions for a future model to fill in later
   - sections should contain explanations, examples, activities, concept cards, or assessments that a learner can use immediately
8. Keep instruction and assessment separate:
   - Learn pages use `pageType: "learn"` and contain instruction using the available catalog formats; graded projects and labs belong in Apply workflows
   - Apply pages use `pageType: "apply"` and contain assessment or practice interactions
   - assessment means mastery evidence, not only quizzes; it may be a quiz, longer test, project, lab, simulation, portfolio task, or rubric-graded submission
   - generate Apply sections through assessment planning first, then route to quiz/test or project generation unless the course requirements specify the assessment type
   - assessment plans should persist on generated Apply section metadata so bad quizzes, projects, modules, or whole courses can be rebuilt later from the same coverage scope and target concepts
   - default Apply coverage is at least 70% of the selected coverage universe; regular module checks usually cover the current module, unit checks may cover current and previous modules, and final-style Apply sections usually cover the whole course
   - quiz sections contain quiz blocks only and should be Apply pages
   - quiz blocks may use `maxAttempts` and `timeLimitSeconds`; omit or leave blank for unlimited attempts or unlimited time
   - quiz blocks may use `passPercentage`; omit or leave blank for neutral score display without pass/fail coloring
   - quiz blocks may use `showAnswers`; default false, but answers are always shown after the final allowed attempt
   - quiz `questions` or `questionBank` should be treated as the total bank; `questionsPerAttempt` may limit how many are displayed per attempt
   - real module quizzes should include at least 10 questions; more than 10 is acceptable when it improves coverage or when the assessment is a unit/final-style check
   - quiz questions should ask learners to use taught content in realistic cases; avoid meta-questions that merely ask which option "demonstrates mastery" of a concept
   - quiz questions must use `question`, `options`, and `answers`; `answers` is an array of zero-based option indexes such as `[0]`, not answer objects or answer IDs
   - each new quiz attempt should randomize question selection, question order, and answer order
9. End every module with a summary section:
   - use `sectionType: "summary"`
   - treat the summary as a module concept inventory, not a prose recap
   - use a `heading` block titled `{PacingLabel} concepts`, such as `Module concepts` or `Week concepts`
   - follow it with one `conceptCard` block per reviewed concept so humans can reorder, edit, or delete concepts one at a time
   - pull summary concepts from the concept cards on the module's prior Learn pages
   - preserve the originating `sourceSectionId` on each `conceptCard` when possible
   - do not invent interpretive categories such as "key concepts", "how the ideas connect", or "common pitfalls" as concept cards
   - do not include quiz blocks in summary sections
10. Add concept cards to Learn pages:
   - every Learn page should end with a `heading` block titled `Concepts introduced` followed by at least one `conceptCard` block
   - each card block should name one raw concept introduced on the page, not generic study tips or LLM interpretation
   - use simple card fields such as `title` and `description`
   - concept names should read like bullet-list terms: `HTTP request`, `Training-serving skew`, `Gradient synchronization`
   - descriptions should be concise definitions of the concept, not prose summaries of the page
11. Use editor-native content blocks for generated output:
   - use `packages/contracts/course-content-formats.json` as the current renderer-backed format list, use cases, constraints, and example shapes; section fill receives only formats enabled for that workflow
   - generated sections must be easy for a human to tweak in the course editor
   - use atomic catalog formats instead of monolithic markdown or large nested block payloads; rubric and submission data belong to project blocks, not unsupported standalone block types
   - use `equation` for standalone formulas, symbolic relationships, or calculation lines that need code-like alignment
   - use `workedExample` only for quantitative, formal, technical, or procedural problems where the learner should see repeatable work; do not use it for interpretive humanities or social-science analysis, historical causation, literary interpretation, ethics discussion, or source-analysis prompts
   - use one `conceptCard` block per concept; do not generate a single `conceptCards` stack except when preserving or repairing a legacy course
   - video blocks should not include a filler title by default; use a separate `heading` block if the video needs a visible label
   - quiz questions should include `multiple: true` only when the UI should render checkboxes; single-answer questions should use `answers: [index]` and omit `multiple` or set it false
   - image and visual blocks should include `url` or `src`, `alt`, optional `caption`, source IDs or generation provenance, and license/provenance metadata when applicable
   - do not generate dedicated code or flashcard blocks until renderer support and catalog entries exist
   - project blocks or project sections should include instructions, artifact type, required evidence, rubric reference, source IDs, one canonical submission type, optional submission methods, and grader workflow metadata when applicable
   - use project blocks for projects, labs, simulations, portfolio tasks, practical exams, or other non-quiz evidence that should be graded against a rubric
   - for lecture-based Learn sections, make a Slideshow the primary instructional medium when it adds value; section fill may author a validated `presentationDocument` working snapshot, while publication stores it independently and records only the exact `presentationRef` and `presentationVersion` in new course revisions
   - author independent mastery checks as standalone `lycium-assessment` V1 documents using `docs/assessment-authoring.md` and `packages/contracts/schemas/lycium-assessment-v1.schema.json`; courses should reference an immutable assessment document and revision with an `assessmentActivity` artifact rather than duplicating its questions or instruments as course blocks; build assessment tasks from the actual preceding lecture/presentation artifacts, instructional scripts, assigned readings, and prior assignments, then add bounded source excerpts where those artifacts do not support a claim
   - use the standalone Assessments application for task composition and delivery; quiz tasks must follow the existing Quiz bank contract, atom practicals must use deterministic supported `AtomicRequirements`, written responses remain ungraded unless a real grader is available, and self-study scores must not be represented as verified academic grades
   - put focused Periodic Table or Atom Studio demonstrations inside the slide using the registered `slide-application` object; reserve `toolActivity` for learner practice or assignments and avoid duplicating the same demonstration
   - use standalone Assessment V1 artifacts for independent assignments and mastery checks, referenced by `assessmentRef` and `assessmentVersion`; keep written responses, Reader, and Video tasks ungraded unless a deterministic grader exists, and retain legacy quiz-only Apply sections for older courses
   - author Stage 3 assessments from the actual preceding slide objects and notes, lesson explanations, worked examples, assigned readings, previous assignments, learning objectives, and prerequisites; only assess taught content and flag prerequisite gaps
   - treat existing slide `notes` as the canonical explanatory lecture script and transcript; deepen the visible slide rather than repeating it, and keep surrounding section text concise
   - use Quick Tools for temporary utility access instead of permanent calculator/reference cards when the utility is incidental to the lesson
   - do not imply that narration, synchronized captions, video timelines, or progressive Blackboard playback are available unless a supported renderer provides them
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
   - text blocks may include inline citation markers such as `[1]`; these are 1-based indexes into the course-wide source index, while each section renders only the subset it uses sorted from lowest to highest citation number
   - for embedded videos, prefer source-record `embedUrl`; do not duplicate untracked raw video URLs in course blocks
   - video blocks may reuse a full video source with an optional `clip` object such as `{ "startSeconds": 185, "endSeconds": 420 }`; omit `clip` to play the whole video
   - for required concepts, prefer source slots with a primary source, fallback sources, and a replacement policy
13. If adding a local course, import it in `App.tsx` and add a `local-*` course entry.
14. Validate structure and coherence before finishing.
15. Treat validation as a catalog gate:
   - generated courses must not enter the catalog until structural validation passes
   - sparse-source drafts may appear as incomplete `needs_sources` artifacts, remain openable, and show source notices at the section level; source readiness gates review and publication rather than outline generation or course access
   - copy readiness evidence into `generation_trace.generation_readiness` whenever backend generation or source-gap resume is involved so review, observability, and eval tools can explain the source-readiness decision
   - every referenced `sourceId` must resolve to a central or course-level source record
   - every section citation must point to a source that supports at least one concept taught or assessed in that section
   - every inline `[n]` citation marker in a text block must resolve to a course-wide source index entry that is also connected to the section or nearby block through `sourceIds`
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
