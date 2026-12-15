# Lycium Assessment Documents

Agents and course authors can create standalone assessment files in the validated Lycium Assessment V1 format. Validate against `packages/contracts/schemas/lycium-assessment-v1.schema.json`, then use the Assessments application to import, edit, preview, and save. A complete atom example is in `packages/contracts/fixtures/valid-assessment-atom.json`.

## Standardized test question bank

The SAT and ACT full-length practice forms use the separate, revisioned question-bank format in `assessment-bank/v1/`, not the standalone/course assessment document. Follow [the content production workflow](assessments/content-production.md) for batch JSON, skill IDs, provenance, independent solving, editorial review, validation, and immutable publication. Published answer keys are public static content, suitable for practice but not protected testing.

As of 2026-12-13, the public inventory supports one nonadaptive SAT form and one Enhanced ACT core form. The current forms are preview content: 170 items have independent-agent and AI-editorial review, 66 remain legacy-unverified, six await editorial review, and none have human editorial approval. Do not label AI or agent review as human approval or psychometric validation. ACT optional Science and Writing are currently unavailable as timed form sections.

## Authoring rules

- Give each assessment and task a unique stable ID. Use revision `0` for a new document; the Assessments library assigns immutable positive revisions when saved.
- Select graded for deterministic self-study grading or ungraded for written assignments. Graded assessments require a passing score from 0 to 100.
- Use the all-tasks completion policy. Optional written responses do not block completion.
- Quiz tasks use the renderer-backed V1 shape: `data.questions` is an array of question objects with `id`, `question`, `options`, zero-based `answers` indexes, and optional explanatory `feedback`. Example: `{"id":"check","type":"quiz","title":"Knowledge check","instructions":"Choose one answer.","data":{"questions":[{"id":"q1","question":"Which?","options":["Correct","Plausible distractor"],"answers":[0],"feedback":"Explain the reasoning."}]}}`. Do not use legacy `prompt`, `document`, `required`, or `correctAnswerIndex` fields for V1 quiz tasks.
- Atom tasks specify an initial atomic document and explicit grading requirements. Supported criteria include particle counts, element symbol, mass number, charge, Pauli, Hund, and supported ground-state checks. Do not advertise unsupported configurations as gradable.
- Written response tasks capture learner text, but V1 does not score or independently verify it.
- Do not include executable code, learner identity, or claims of secure academic grading. Public results are self-study records.
- Native applications use shared Lycium embed routes. Assistance permissions are clamped by the parent embed, and Atom Studio assessment mode suppresses assistance.
- Courses reference a versioned assessment artifact and receive its completion event. Legacy course quiz blocks remain supported.
- Keep assessment documents self-contained and renderer-backed. Do not copy individual task questions into course JSON; attach the exported versioned assessment document as an `assessmentActivity` artifact.
- Publish authored assessments as independent versioned artifacts. New course revisions store `assessmentRef` and `assessmentVersion`; inline `assessmentDocument` is retained only for legacy compatibility or transient quality evaluation.
- Build assignments from actual instruction: preceding Slideshow slides and speaker notes, lesson material, worked examples, assigned readings, previous assignments, and measurable objectives. Do not assess an unexplained prerequisite.
- The Reader and Video Player can deliver configured readings and clips through the shared iframe host. Their completion events represent viewed material, not demonstrated comprehension. Keep these tasks ungraded unless deterministic grading is implemented.
- Course-generation quiz writing receives the actual preceding lesson blocks, including Slideshow slide text and speaker notes, worked examples, equations, assigned-reading references, and bounded Library excerpts. It also receives previous assignment prompts to avoid unnecessary repetition. Assess only material taught or supported by those artifacts; do not infer content from a title or outline alone.
- The staged course-generation workflow can author either supported Assessment V1 tasks directly or adapt a legacy validated quiz section. During publication, document snapshots are persisted to the hosted artifact repository and removed from the course wrapper; the exact ID and revision remain in the course structure. Quality review receives the artifact transiently before publication.
- Standalone Assessments supports local IndexedDB drafts and authenticated hosted drafts/published revisions. Public reads are restricted to published public revisions; owner-only drafts and immutable revision writes are protected by RLS and validated RPCs.

## Independent authoring workflow

The standalone app's **Generate assessment with AI** action calls `POST /v1/authoring/assessments`; presentation generation uses the sibling `/v1/authoring/presentations` route. Both use Lycium's active verified agent profile/provider and existing document validators. Requests are bounded, may omit course context, and can include objectives, prerequisite knowledge, Library queries, instructional artifacts, prior assignments, and preferences. The route performs a bounded search against the existing hosted Library RPC and returns citations with publication, edition, section, page, attribution, and license provenance. Search is enrichment: unavailable Library retrieval is reported as zero evidence, not treated as proof that the Library lacks coverage.

The response is a reviewable draft, never auto-published. The standalone UI saves it to local IndexedDB for anonymous users and also saves an owner-only hosted draft when signed in. Hosted publication creates an immutable revision. The exact Slides/Assessment document remains independently addressable; course association is optional metadata, not a generation prerequisite. Users should review content, source use, and answer keys before publication.
