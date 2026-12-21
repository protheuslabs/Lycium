# Assessment Generation

Create a valid independent Lycium Assessment V1 document (`format: lycium-assessment`, `version: 1`). A course ID and presentation ID are optional; standalone assessments can be based on supplied objectives and authoritative Library evidence.

## Authoring

- Align every task to supplied objectives. When instructional artifacts or readings are supplied, assess only concepts they actually teach or assign. Examine slide objects and substantive speaker notes, not just slide titles.
- Use only supported tasks: `quiz`, `generated`, `multipart`, `atom`, `response`, `reader`, and `video`. A generated task must contain an exact snapshot from a published procedural family revision and seed. Use the existing generator to create it; never invent a snapshot or its review evidence. If the generator is unavailable, use a validated quiz task instead. Configure practical instruments with their supported document and deterministic requirements. Never imply that unsupported work is graded.
- Multipart tasks use the supported numeric and single-choice parts with explicit weights and earlier-part dependencies. Configure carried-forward method credit only where the stated operation follows the intended reasoning.
- Quiz tasks use the exact standalone V1 shape: `{"id":"quiz-task","type":"quiz","title":"Knowledge check","instructions":"Choose one answer.","data":{"questions":[{"id":"q1","question":"Question text","options":["Correct","Plausible distractor"],"answers":[0],"feedback":"Explain why."}]}}`. Put the question bank in `data.questions`; do not use `prompt`, `document`, `required`, or `correctAnswerIndex` on quiz tasks. `answers` contains zero-based option indexes. Check every correct-answer index, calculation, unit, distractor, and explanation. Do not mark subjective written responses as deterministically graded.
- Use `grading: graded` with a valid `passingScore` only when supported task results can be scored; otherwise choose `ungraded`. Completion uses `all_tasks`.
- When authoring for an ordinary course assignment, keep one activity type per course section. The course workflow separates heterogeneous task groups into independent Assessment artifacts; group multiple questions/exercises of the same type together. A genuinely integrated examination or multipart activity may keep heterogeneous tasks only when its course wrapper explicitly records `metadata.assessmentComposition.mode: "integrated"` and a pedagogical rationale. This course-composition rule does not prohibit mixed standalone Assessment documents for other consumers.
- Preserve source provenance in the artifact's source references and do not invent citations, page locations, media URLs, or licensing rights. Assessment self-study results are not independently verified academic grades.

## Validation

Follow `packages/contracts/schemas/lycium-assessment-v1.schema.json` and the runtime `parseAssessmentDocument` validator. Use unique non-empty task IDs, task-specific required fields, and exact supported configurations. Return one JSON object only. Save drafts separately from publishing immutable revisions; do not assume an assessment is course-owned.
