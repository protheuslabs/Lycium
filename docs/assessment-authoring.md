# Lycium Assessment Documents

Agents and course authors can create standalone assessment files in the validated Lycium Assessment V1 format. Validate against `packages/contracts/schemas/lycium-assessment-v1.schema.json`, then use the Assessments application to import, edit, preview, and save. A complete atom example is in `packages/contracts/fixtures/valid-assessment-atom.json`.

## Authoring rules

- Give each assessment and task a unique stable ID. Use revision `0` for a new document; the Assessments library assigns immutable positive revisions when saved.
- Select graded for deterministic self-study grading or ungraded for written assignments. Graded assessments require a passing score from 0 to 100.
- Use the all-tasks completion policy. Optional written responses do not block completion.
- Quiz tasks use Lycium's existing quiz question bank format (question, options, and zero-based answer or answers) and are scored by the existing Quiz renderer.
- Atom tasks specify an initial atomic document and explicit grading requirements. Supported criteria include particle counts, element symbol, mass number, charge, Pauli, Hund, and supported ground-state checks. Do not advertise unsupported configurations as gradable.
- Written response tasks capture learner text, but V1 does not score or independently verify it.
- Do not include executable code, learner identity, or claims of secure academic grading. Public results are self-study records.
- Native applications use shared Lycium embed routes. Assistance permissions are clamped by the parent embed, and Atom Studio assessment mode suppresses assistance.
- Courses reference a versioned assessment artifact and receive its completion event. Legacy course quiz blocks remain supported.
- Keep assessment documents self-contained and renderer-backed. Do not copy individual task questions into course JSON; attach the exported versioned assessment document as an `assessmentActivity` artifact.
- Course-generation quiz writing receives the actual preceding lesson blocks, including Slideshow slide text and speaker notes, worked examples, equations, assigned-reading references, and bounded Library excerpts. It also receives previous assignment prompts to avoid unnecessary repetition. Assess only material taught or supported by those artifacts; do not infer content from a title or outline alone.
- The current staged course-generation handoff packages generated quiz tasks as an immutable revision-1 assessment snapshot inside the course version. The standalone Assessments library currently persists author-managed documents and revision history in browser IndexedDB; shared server-side assessment-document storage is a later persistence capability.
