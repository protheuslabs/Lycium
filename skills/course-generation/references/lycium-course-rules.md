# Lycium Course Generation Rules

## Program and Cluster Rules

- Use `Program` for complete pathways such as career paths, certificates, degree-equivalent paths, skill paths, exam prep, or microcredentials.
- Use internal `RequirementGroup` records for learner-facing clusters, tracks, foundations, elective pools, capstones, bridge work, remedial work, labs, and seminars.
- A program is not a flat course list. It is a structured set of requirements that may be satisfied by courses, assessments, projects, competencies, or learning-hour thresholds.
- Keep the display hierarchy tree-shaped for learners, but keep prerequisites in a separate dependency graph so prerequisites can cross clusters and courses.
- Courses are reusable learning execution objects. Do not duplicate a course just because two programs need it.
- Program completion rolls up from requirement satisfaction into requirement groups and then into the program.
- Validate every course, assessment, project, and competency reference before publishing program data.
- Course records may include an optional top-level `prerequisites` array.
- Course records may include an optional top-level `courseEquivalencies` array for real or representative college catalog parity.
- Course equivalency records may include `institution`, `department`, `courseCode`, `title`, `url`, `catalogYear`, and `notes`.
- Treat course equivalency records as reference/parity metadata, not as formal transfer credit or articulation agreements unless the source explicitly supports that claim.
- Planned catalog-visible course wrappers should also include `metadata.prerequisiteCourseIds`.
- Empty planned course wrappers may use `modules: []` until the course is built out.
- Passive generation and active generation should be separate modes.
  Passive generation plans, organizes, links, or proposes curriculum through program contracts, cluster plans, course wrappers, source requests, fit evidence, and review candidates. It should not generate learner-facing lesson content or silently attach parent structures when threshold or review gates are missing.
  Active generation materializes source-backed course content through source-packet outline creation, module and section planning, section fill, module Apply generation, module summary generation, module assembly, active batches, quality reports, and review promotion.
- Program generation, cluster generation, course-wrapper generation, and course-content generation should be separate workflows.
- Program brief generation is the topmost passive workflow. Before generating requirement groups, create an inspectable `program-brief-v1` artifact that captures the user goal, program title, program type, field, level, target audience, target outcome, short description, learning outcomes, broad requirement group plan, evidence mode, and assumptions. The brief must not materialize course IDs, wrappers, or active-generation plans.
- Cluster generation should emit inspectable `cluster-plan-v1` artifacts and a `cluster-quality-report-v1` before course wrappers are created. A cluster plan should carry purpose, outcomes, dependency profile, required concepts, assembly readiness, and abstract `cluster-course-kind-v1` records without creating wrappers, build tasks, modules, sections, or learner-facing content.
- Course-wrapper generation should emit a `course-wrapper-quality-report-v1`. Wrapper rows should include source requests, active-generation plans, course-build tasks, prerequisite metadata, placeholder policy, and no modules, sections, or learner-facing content.
- Course template generation should be the first active course-content workflow. It should emit a `course-template-v1` artifact and `course-template-quality-report-v1` with resolved title, short description, scope, learning outcomes, source packet/source ID handoff, and course coverage checklist before module planning. It must not create modules, sections, build tasks, or learner-facing content.
- Course template generation must define required concepts and learning outcomes early, then pass those down as the curriculum handoff. It should not derive the course skeleton from generic prompt words or blanket structures such as "concepts for college class." Long documents, PDFs, source packets, and benchmarks may expose source-type-specific handoff metadata, but downstream workflows should consume the shared `course-coverage-checklist-v1` rather than rebuilding the skeleton from word frequency.
- Course module outline generation should emit a `course-module-outline-quality-report-v1`. Source-packet module outlines should validate source-packet usability, module titles, module learning objectives, module concept keywords, module source IDs, duplicate module titles, target section counts, and the absence of learner-facing lesson content.
- The course template resolves scope, required concepts, depth, and observable outcomes before planning modules or sections. Preserve requested credits and study time; infer missing values and label their basis. Use supplied neighbor coverage to distinguish confirmed prerequisites, this course's responsibilities, and follow-on material.
- Broad module labels are acceptable only when backed by concrete assigned coverage items and `coverageMustTeach`. The separate section planner produces section titles and objectives after module allocation and must account for every required concept.
- Before fallback or under-sourced module planning, generate a course-level `course-coverage-checklist-v1` required-topic inventory. Module planning should assign every required coverage item to a module, and section planning should carry assigned coverage item IDs plus `coverageMustTeach` into hidden section handoff metadata before section fill.
- Module section planning should be a separate active workflow from module outline generation and section fill. It should expand one module outline into section-plan records and add planned empty section shells to the course/module structure with section titles, planning-only descriptions, learning objectives, concept keywords, candidate source IDs in metadata, and empty `content` arrays before section fill starts.
- Section objectives must preserve the measurable actions, conditions, and precision requirements from parent module and topic outcomes. Assigning every concept label does not by itself preserve a required skill.
- Section fill should be the only active workflow that replaces planned empty section shells with learner-facing content blocks.
- Section fill should preserve source IDs only for sources the generated section actually uses. It should not auto-attach the full planned, module, or course source list just because sources were available.
- Course, module, and section content-fill runs should be thin orchestrators over section fill. They may loop through planned empty sections, save progress after each section, add module Apply/Summary artifacts after lesson sections are filled, and support scoped retries, but they should not bypass the section-fill workflow with a separate content writer.
- Module Apply generation should be a separate active workflow after section fill and before module assembly. It should orchestrate assessment planning, routed quiz/test generation, routed project generation, and final Apply-section validation rather than writing assessment content directly.
- Assessment planning should inspect filled lesson content plus course/module requirements to decide whether the Apply section should be a quiz/test or project unless a requirement specifies the assessment type. Ordinary module checks may default to quizzes, while capstone, lab, design, project, portfolio, or final-style modules may route to projects or larger checks.
- Assessment plans should record assessment kind, scale, coverage scope, minimum content coverage ratio, target section IDs, target concept IDs, target coverage item IDs when available, and inherited quiz/project specs before routed generation starts. Default minimum content coverage is 70% for both quizzes/tests and projects. Regular module checks usually cover the current module, unit checks may cover current and previous modules, and final-style Apply sections usually cover the whole course.
- Quiz/test generation and project generation should be separate sub-workflows with separate rules. Quizzes must ask realistic content questions that make learners calculate, classify, interpret, predict, or apply taught ideas, must not use generic meta-prompts such as "Which answer best demonstrates mastery of X?", and must include at least 10 valid questions for module quizzes with larger banks for unit or final-style checks. Quiz specs may include question count, time limit, question types, and multiple-answer ratio, defaulting multiple-answer ratio to 0. Projects should include instructions, required evidence, rubric criteria, one canonical submission type, project spec metadata, and grader workflow metadata.
- Apply sections should omit section/block source IDs so they do not render source footers, because they assess the course content itself. Empty assessment payloads should fail instead of being hidden in module assembly.
- Module summary generation should be a separate active workflow after section fill and before module assembly. It should create or validate concept-card inventories from filled Learn sections, preserve `sourceSectionId`, and copy only source IDs already present on summarized concepts or lesson sections.
- Passive workflows should hand off to active workflows through explicit artifacts such as course wrappers, source requests, source packets, `metadata.activeGenerationPlan`, `metadata.courseBuildOutline`, and course build tasks.
- Curriculum assembly inference should use shared thresholds before generating or attaching parent structures: cluster generation from orphaned courses requires at least 3 related courses and treats 4+ as recommended; program generation from orphaned clusters requires at least 2 related clusters and treats 3+ as recommended. Below the minimum, surface fit candidates only.
- Cluster generation should search existing courses and inspect internal fit evidence such as module titles, section titles, concept cards, tags, descriptions, and taxonomy before linking an existing course to a requirement.
- Missing or uncertain courses should become explicit wrappers with source needs, prerequisite metadata, generation prompts, and active-generation plans instead of hollow full courses.
- Active generation may materialize large courses in module batches, usually two modules at a time, while ungenerated sections remain explicit `not_generated` states with learner-facing placeholder text such as `Section not yet generated`.

## Pseudo Workflow

Use the course JSON as both the output artifact and the progress tracker.

Course generation should move through named gates that can be checked by deterministic validators and later by LLM-assisted evals. The backend source of truth for gate names is `services/lycium-api/app/course_generation_gates.py`: `intake`, `source_corpus_preflight`, `benchmark_intake`, `requirement_extraction`, `commonality_analysis`, `source_analysis`, `source_enrichment`, `classification`, `scope`, `module_structure`, `section_structure`, `content_draft`, `assessment`, `media`, `summary`, `validation`, `quality_eval`, and `review_publish`.

The `source_enrichment` gate should use Source Index in reverse before treating source coverage as blocked: search indexed records for missing concepts, replacement sources, benchmark evidence, and media candidates, then record accepted results as source-packet or source-slot evidence. Newly submitted sources should also run through source-fit analysis against abstract course/program/concept descriptors so reviewers can decide whether a source should improve existing content.

Backend LLM experiments should return `quality_report.evals` before persistence. Use those deterministic eval dimensions to judge structure, instructional substance, assessment quality, concept-card integrity, source grounding, media support, and course specificity before a generated course is accepted for review.

1. Scope the course.
   Define audience, level, prerequisites, desired outcome, duration, expected workload, source standards, assessment style, exclusions, and a short catalog description.

2. Plan modules around the required outcomes and workload.
   Start with 10-20 modules for a full course. Each module should represent a major arc in the course, with the count adjusted to the intended depth and scope.
   Prefer structured source handoffs in this order when available: benchmark requirements, source-packet decisions, document maps/TOCs for long files, then prompt-derived fallback concepts. Do not let raw prompt tokens become the primary structure when a better concept or source-structure handoff exists.

3. Choose the learner-facing pacing label.
   Select exactly one label for the whole course: `Module` or `Week`. Record it in `metadata.pacingLabel` and use it consistently in module titles and progress-facing names. Any legacy summary titles and concept-card titles should follow the same label. Do not mix `Module` and `Week` in learner-facing titles in the same course.

4. Plan 4-15 units per module/week.
   A unit is one focused learner-facing lesson or assessment target. Units should be ordered by prerequisite relationship and conceptual difficulty.

5. Break each unit into sub-units.
   Each sub-unit should represent one individual idea, pattern, case, worked example, procedure, source excerpt, or practice target.

6. Source each idea.
   Find reputable sources for the idea level, not only the course level. Prefer primary docs, textbooks, academic sources, standards bodies, established university material, and reputable technical talks.
   When many sources are submitted, first run source corpus preflight. Use included sources as the course corpus and exclude irrelevant sources from requirements, lessons, quizzes, and citations unless a reviewer restores them.
   If submitted sources do not satisfy the course's source coverage and source-strength policy, create or preserve a `needs_sources` draft with structured `metadata.sourceGaps`, a coherent outline, and empty planned section shells. If no sources were requested, draft the actual lessons from established knowledge, with concrete examples and practice and no invented citations. A complete prompt-only draft still needs source review. Do not generate learner-facing filler or gate outline generation by raw source count; one comprehensive textbook or source packet can be sufficient when it covers the required concepts well.
   Map accepted sources to required concepts before drafting. Course-level source records are the full inventory, but section and block `sourceIds` should only be added for sources actually used by that page or block.
   For uploaded files or long source documents, use bounded, stage-relevant excerpts for lesson, quiz, media, and summary prompts. Do not pass full extracted documents into every staged model call.

7. Author independent instructional artifacts.
   For a new V1 course, author the complete instruction in a Slideshow document. The course Learn section contains exactly one Slideshow reference with a stable artifact ID and revision; during generation, a validated working document may be carried transiently until it is persisted. Do not put prose, equations, worked examples, diagrams, readings, practice, or standalone tools in the course section. Use the slide notes as substantive teaching scripts, not captions.

8. Draft an independent assignment or assessment.
   Create Assessment V1 documents after the relevant instruction and readings. Each ordinary learner activity gets its own titled course section and versioned `assessmentActivity` reference, so reading, practical work, written responses, and knowledge checks have independent completion state. Keep multiple questions or exercises of the same activity type together. Mixed task types are valid only for a pedagogically justified integrated assessment, explicitly identified in course section metadata with a rationale. Put task directions and learner-facing content in the artifact. Assess only previously taught or assigned material; use actual preceding slides, scripts, readings, and prior assignments as inputs. Assessment task counts follow the plan; legacy quiz-block rules do not constrain Assessment V1 documents.

9. Preserve concepts and competencies as metadata.
   Keep concept definitions, objective relationships, competencies, prerequisites, and provenance available for planning, search, and assessment alignment. They are not standalone learner-facing course blocks. A summary section is optional; when useful, deliver its learner-facing content as a Slideshow or Assessment artifact.

10. Validate the course.
   Check continuity, source coverage, missing prerequisites, repetition, pacing, assessment alignment, and JSON validity.

11. Gate catalog intake.
   Generated courses must pass structural validation and source-reference validation before appearing in the learner catalog.
   Source-gapped planning drafts may appear as incomplete `needs_sources` artifacts and remain openable. Show source notices at the section level; source readiness gates review and publication rather than outline generation or course access.

12. Use quality evals before review.
   LLM-generated drafts should be inspected through `quality_report.evals`; rejected drafts should remain available for prompt/source/gate tuning rather than being silently discarded.
   For college-level quality, inspect actual instruction and assess whether it prepares learners to apply each required outcome. Record semantic review and live-generation evidence using the [teaching quality rubric](../../../docs/course-generation-quality-acceptance.md).

## Progress Metadata

Use metadata to keep work structured while generating.

```json
{
  "metadata": {
    "scope": {
      "audience": "junior CS students",
      "level": "intermediate",
      "duration": "14 weeks",
      "outcome": "design and evaluate production ML systems",
      "prerequisites": ["Python", "basic machine learning"],
      "exclusions": ["full derivations of every optimizer"]
    },
    "generationPlan": {
      "status": ["scoped", "modules_planned"],
      "modules": [],
      "unitMap": {},
      "ideaMap": {},
      "sourceMap": {}
    }
  }
}
```

The renderer can ignore planning metadata. It exists so agents do not lose the structure while filling in large courses.

## Required Course Shape

- Course JSON must contain `title`, optional `shortDescription`, optional `difficultyLevel`, optional `category`, optional `department`, optional `tags`, optional `learningTypes`, optional `courseEquivalencies`, optional `orderMandatory`, optional `prerequisites`, optional `metadata`, optional `sourceIds`, and `modules`.
- Generated courses should include `shortDescription`: a concise one-sentence course summary for catalog cards, ideally 80-160 characters.
- Use `category` for one broad university-style college or school category, then choose `department` only from the departments nested under that selected category. Use `tags` for more specific subject labels.
- Classify by the course's primary learning domain, learner purpose, and program role. Do not mechanically map `courseEquivalencies[].department` into top-level `category` or `department`; parity records are reference metadata and may describe a service department, cross-listed analogue, or catalog source rather than the best Lycium catalog home.
- Keep `learningTypes` as an array. Leave it empty until learning-type support is implemented.
- Use `courseEquivalencies` for college catalog parity references while keeping the Lycium course title independent.
- Use `prerequisites` for course, competency, assessment, program, or external prerequisites.
- Use `metadata.prerequisiteCourseIds` on planned/wrapper courses for fast catalog and program tooling.
- Substantial generated courses should set `metadata.pacingLabel` to exactly `Module` or `Week`.
- Each module must contain `id`, `title`, optional `sourceIds`, and `sections`.
- Each section must contain `id`, `title`, optional `sectionType`, optional `pageType`, optional `sourceIds`, and `content`.
- Use `pageType: "learn"` for instructional pages and `pageType: "apply"` for quiz, assessment, or practice pages.
- Prefer stable readable IDs for local courses and stable generated IDs for backend-generated courses.

## Structure Constraints

- The course must have a clear through-line from first module to final outcome.
- Each module must have a distinct role in that through-line.
- Use either `Module` or `Week` consistently in learner-facing titles. If module titles use `Week 1: ...`, summary titles and summary concept-card titles should use `Week`; if module titles use `Module 1: ...`, they should use `Module`.
- Each unit must teach one bounded objective.
- Each sub-unit must be small enough to source, teach, and assess.
- Advanced ideas must not appear before prerequisite ideas.
- Reuse terms consistently across the course.
- Avoid modules that are only lists of topics; every module needs a learning arc.
- Include examples, practice, and assessment often enough for a real online course experience.
- Do not allow catalog-visible courses to contain placeholder prose such as "learners should study", "the model should explain", or section text that merely describes what content should be generated later.
- Prefer coherent depth over broad but shallow coverage.

## Legacy Course Block Compatibility

`packages/contracts/course-content-formats.json` is the authoritative list of renderer-backed course block formats for legacy documents and compatibility workflows. New artifact-first V1 generation uses only the independent Slideshow and Assessment formats in that catalog. The block definitions below describe legacy material that may need to be read or repaired; they are not permission to emit those blocks in new course sections.

- `text`: instructional prose in `value`, optionally with `heading`.
- `heading`: standalone section/block label such as `Concepts introduced`.
- `conceptCard`: legacy rendered concept card; keep new concept data in non-rendering course metadata.
- `equation`: standalone formula or symbolic relationship lines. Use `equation` or `equations`, optional `notation`, optional `caption`, and local `sourceIds` when applicable. Use readable ASCII math for now.
- `workedExample`: quantitative, formal, technical, or procedural worked problem with `problem`, `given`, `find`, `steps`, `workedAnswer`, and `check`/`checks`. Do not use this block for interpretive humanities or social-science analysis, historical causation, literary interpretation, ethics discussion, or source-analysis prompts; write those as regular explanatory/practice text.
- `image` / `visual`: instructional image, chart, or diagram. Use `url` or `src`, required `alt`, optional `caption`, optional `credit`, optional `license`, optional `generatedBy`, and local `sourceIds`.
- `video`: embedded material. Prefer `sourceIds` that resolve to a source record with `embedUrl`. Use optional `clip.startSeconds` and `clip.endSeconds` when only a slice of the video supports the section; omit `clip` for the full video. Do not add filler video titles; use a separate `heading` block if a visible title is needed.
- `iframe`: generic embedded web resource for interactive or external material.
- `quiz`: assessment only. Use nested `questions` for multi-question quizzes.
- `project`: applied work such as a project, lab, simulation, portfolio task, or practical exam. Use one canonical `submissionType`, such as `text`, `link`, `doc`, `image`, or `file`; if that type supports multiple methods, record those separately as `submissionMethods`.
- `game`: hands-on practice placeholder or project-like activity.
- `conceptCards`: legacy render-compatible concept stack. Do not generate this for new courses unless preserving or repairing a legacy course.
- `summary`: not a block type. A new summary section is optional and, if used, contains one independent artifact reference.

Legacy Learn-page concept-card example (do not generate for new V1 courses):

```json
{
  "type": "heading",
  "title": "Concepts introduced"
},
{
  "type": "conceptCard",
  "title": "Training-serving skew",
  "description": "A mismatch between data, features, or preprocessing used in training and those used during production inference."
}
```

Legacy module/week-summary concept-card example (do not generate for new V1 courses):

```json
{
  "type": "heading",
  "title": "{PacingLabel} concepts"
},
{
  "type": "conceptCard",
  "title": "Training-serving skew",
  "description": "A mismatch between data, features, or preprocessing used in training and those used during production inference.",
  "sourceSectionId": "section-id"
}
```

## New V1 Artifact-First Page Rules

- Learn pages use `pageType: "learn"`.
- Apply pages use `pageType: "apply"`.
- Every newly generated Learn section contains exactly one versioned Slideshow artifact reference.
- Every newly generated Apply section contains exactly one versioned Assessment artifact reference.
- Do not render section descriptions, objectives, or concept metadata as learner-facing instruction.
- Legacy course sections remain renderable and may retain their historical blocks; new generation, regeneration, and publication must not use legacy blocks as a fallback.
- During staged generation, a validated working document may travel transiently in its matching artifact block until it is persisted. Published wrappers use the stable artifact ID and exact revision, not an inline working snapshot.
- Course-generated artifacts are not publicly discoverable by default. Public access through a known course reference is separate from adding an artifact to a public catalog.
- Use the registered application and content-format catalogs for real capabilities. Prefer a native clean export for a domain-specific static visual, or the shared iframe route when interaction adds learning value. Preserve the native source document and rendering provenance.

## Legacy Quiz Rules

- These rules apply only to legacy course quiz blocks. New V1 assessments are standalone Assessment documents.
- Legacy quizzes must be assessment-only sections.
- A quiz section must contain quiz blocks only.
- Do not include instructional text, readings, videos, source summaries, examples, labs, or remediation inside a quiz section.
- Put the lesson section first, then add a following `Quiz: ...` section.
- Mark quiz-only sections with `sectionType: "assessment"` when authoring new JSON or backend-generated sections.
- Mark quiz-only sections with `pageType: "apply"`.
- Quiz questions should assess concepts taught or sourced in prior lesson sections through realistic content tasks. Avoid generic meta-questions that ask which answer "demonstrates mastery" of a concept without requiring the learner to use the concept.
- Generated Apply sections should persist compact `metadata.assessmentPlan` values for rebuilds, including assessment kind, scale, coverage scope, minimum content coverage ratio, target section IDs, target concept IDs, target coverage item IDs, and the quiz/project spec used to generate the block.

## Legacy Quiz Item Rules

These question-bank rules apply to legacy inline course quizzes. New V1 assessments use standalone Assessment V1 tasks and follow their validated contract and assessment plan.

- Use `questions` for quizzes that contain more than one question.
- Treat `questions` or `questionBank` as the total question bank.
- Real module quizzes should include at least 10 questions. More than 10 is acceptable when it improves coverage or when the assessment is a unit/final-style check.
- Use `questionsPerAttempt` only when each attempt should display a subset of the bank. Omit it or leave it blank to display the full bank.
- Each new attempt should randomize question selection, question order, and answer order.
- Keep a currently open attempt stable when the learner navigates away and returns.
- Each quiz question must use `question`, `options`, and `answers`.
- Use `answers` as an array of zero-based option indexes, even for single-answer items.
- Do not model answers as answer objects or answer IDs.
- Use `timed: "f"` unless the user explicitly asks for timed assessment.
- Use `maxAttempts` only when attempts should be limited. Omit it or leave it blank for unlimited attempts.
- Use `timeLimitSeconds` only when time should be limited. Omit it or leave it blank for unlimited time.
- Use `passPercentage` only when the quiz should show pass/fail coloring. Omit it or leave it blank for neutral score display.
- Use `showAnswers: true` only when answers should be shown after each submitted attempt. Default is false.
- Always show answers after submission on the final allowed attempt when `maxAttempts` is set.
- When answers are shown, selected wrong answers should display a red x over the radio or checkbox, and correct answers should display a green check over the radio or checkbox.
- Quiz UI displays attempts as current attempts over max attempts and time as elapsed time over max time.
- Submitted quiz attempts should display their score in the center of that attempt's metadata row.
- Do not put explanations or instructional paragraphs inside quiz prompts.
- Keep one submit button per quiz block; do not model submit controls in JSON.

## Legacy Module/Week Summary Rules

These rules apply only when reading or repairing pre-artifact legacy courses. New V1 courses use the artifact-first policy above; a summary is optional and must reference a Slideshow or Assessment artifact.

- Legacy courses may end with a summary section that aggregates the module's raw concepts.
- Mark module summaries with `sectionType: "summary"` when authoring JSON or backend-generated sections.
- Mark module summaries with `pageType: "learn"`.
- Summary sections are instructional Learn pages, not assessments.
- Use one `heading` block titled `{PacingLabel} concepts`, such as `Module concepts` or `Week concepts`, followed by one `conceptCard` block per reviewed concept.
- Pull the summary concepts from the `conceptCard` blocks in the module's preceding Learn pages.
- Summary concept card objects should remain simple raw data, usually `{ "type": "conceptCard", "title": "Concept name", "description": "Concise definition.", "sourceSectionId": "section-id" }`.
- Do not include quiz blocks in module summary sections.
- Do not use interpretive prose headings such as "Key concepts", "How the ideas connect", "Common pitfalls", or "What you can do now" as concept cards.
- Do not add new concepts on the summary page unless they were introduced on a prior Learn page in the same module.

## Source Records

- Store reusable source metadata in `apps/lycium-web/src/courseData/sourceRecords/`.
- Each source record should include:
  - `id`
  - `type`
  - `title`
  - `url` when public
  - `embedUrl` for embeddable videos
  - `localPath` for local-only material, when relevant
  - `usedByCourseIds`
  - `usedByCourseTitles`
- Course records should reference sources using `sourceIds`.
- Use source IDs at course/module scope for available source catalogs, and at section/block scope only for sources actually used in that section or block.
- Narrow source IDs as the content narrows. Course-level source IDs are the full accepted inventory, module-level source IDs support that module, and section/block source IDs should not be added unless the local content uses those sources.
- Text blocks may include inline citation markers such as `[1]`. Citation numbers are 1-based positions in the course-wide source inventory. Sections render only the sources used locally, sorted by those course-wide citation numbers.
- Do not blanket-cite the same full course source list on every page.
- Do not render source footers for Apply/assessment sections.
- If a block fetches or embeds material from a link, it must reference the source record for that link.
- Generated courses must include course-level `sourceRecords` for generated/local-only sources or reference existing central source records.
- Uploaded files, PDFs, source packets, and other input artifacts used during generation must become course-level source records with file/citation metadata such as filename, MIME type, source document URL, source ref, extractor/reader provenance, and citation data when available. Do not store full extracted source text inside the source record.
- Do not accept unresolved `sourceIds` in generated courses.

## Course Health Rules

- Course health is the shared review surface for learner feedback, source suggestions, deterministic quality evals, validation findings, and reviewer decisions.
- Do not store health state inside course JSON. Store it in separate operational records so the course artifact stays portable and stable.
- Feedback records may include the latest rating, rating events, optional written notes, feedback magnitude, source suggestions, and timestamps.
- Store magnitude as a numeric 1-3 value; UI emoji are only presentation.

## Multimedia lecture composition

- New V1 Learn sections use a versioned Slideshow artifact as their instructional medium. Choose its structure and media for educational value, not to meet a component quota.
- Use the existing slide `notes` as the canonical explanatory script and transcript. Scripts explain the visual and do not simply repeat visible slide content. Keep surrounding text concise and do not duplicate a complete lecture article.
- New slides may represent that script as ordered stable `lecture.sentences`; their text must concatenate exactly to `notes`. Use validated sentence-start `lecture.cues` to update the complete native document of an existing Atom Studio, Molecule Studio, or Blackboard application when a progressive demonstration helps teach. Cues cannot change app identity or permissions. Seek and manual stepping resolve the last cue at or before the selected sentence.
- Assign pedagogical intent explicitly: scored formative practice is an Assignment; an Assessment measures learning through supported scoring and feedback. Do not infer the distinction solely from whether an artifact is graded. Legacy records may retain compatibility inference.
- Pin verified presentation references and revisions. Include snapshots only when a production workflow validates and stores them with the course revision.
- Use native instruments for focused demonstrations only when their real embedded configurations fit the intended learning objective. Use Quick Tools for temporary utilities instead of permanent lesson cards.
- Browser/device narration and manual sentence captions are available. Cached generated audio has no reviewed timing manifest, so do not claim word-synchronized highlighting or use its elapsed time to drive scene cues. Do not claim synchronized video playback.
- Use `unknown`, `healthy`, `watch`, and `needs_review` as the coarse health statuses.
- Treat `watch` as a reviewer queue signal and `needs_review` as a revision or publish blocker unless an explicit reviewer override is recorded.
- Suggested sources should be reviewed before they become central source records or cited course material.
- Future LLM evals should write into or be summarized by the same course-health mechanism rather than becoming disconnected quality artifacts.

## Local Catalog Rules

- Add new local courses in `apps/lycium-web/src/courseData/`.
- Import the course in `apps/lycium-web/src/App.tsx`.
- Add a `CourseEntry` with a stable `local-*` key.
- The app will generate a URL with `/courses/{slug}-{key}`.

## Validation Checklist

- Scope metadata exists for substantial generated courses.
- Modules, units, and ideas have been planned before full content is drafted.
- New course sections contain only the matching independent artifact; no loose learner-facing content is allowed.
- Every section has a clear `pageType` of `learn` or `apply`.
- New V1 courses use only versioned Slideshow references in Learn sections and Assessment references in Apply sections; optional summaries are artifacts too.
- Legacy concept-card and quiz requirements apply only when validating or repairing legacy courses.
- Artifact-only generation rejects loose section blocks and missing artifact revisions before the course can be published.
- Every source ID referenced by a course exists in `sourceRecords/`.
- Generated and remote course entries are rejected before catalog insertion if referenced source IDs do not resolve.
- Sparse-source drafts use `metadata.sourceCoveragePolicy`, `metadata.sourceGaps`, optional `metadata.sourceGapSuggestions`, and lifecycle status `needs_sources`.
- Blocking source gaps require review notices and prevent publication, but they do not prevent a best-effort outline, empty planned section shells with handoff metadata, or learner access to the draft.
- Every quiz has the intended number of questions.
- Assessments test only previously taught or sourced material.
- The frontend build passes after TypeScript or JSON import changes.
