# Assessments

## Scope and current capability

The Assessment Library offers untimed SAT/ACT section samplers and can assemble a versioned, blueprint-sized nonadaptive SAT form and Enhanced ACT core form from the public question bank. Its shared player supports timed modules, answer selection and numeric entry, navigation, review flags, elimination, calculator/reference affordances, same-device recovery, raw results, question review, and targeted skill practice.

## Capability review — 2026-12-13

| Learner workflow | State | Evidence / next action |
|---|---|---|
| Discover current inventory and availability | implemented | `ExamPrepLibrary.tsx` and generated public manifest show section counts, form availability, and review evidence. |
| Complete one SAT and ACT core form | implemented; desktop Chromium acceptance passed | `fullLengthExam.ts` assembles 98-question SAT and 131-question ACT forms. The SAT E2E covers answer, flag, navigation, refresh recovery, timers, break, report, review, and targeted practice; ACT E2E covers the three timed core sections and report. |
| Navigate, flag, answer, and recover timed modules | partial | Timestamp-based state and local recovery are implemented; verify with full browser acceptance and edge-case transitions. |
| View raw performance by section, domain, skill, and difficulty | implemented in code | `FullLengthExamPlayer.tsx`; no official scaled score or psychometric calibration is claimed. |
| Review answers and begin focused skill practice | implemented in code | Missed/flagged/unanswered review filters and Practice Engine handoff are present; browser acceptance pending. |
| Launch SAT two-stage adaptive simulation | missing | First release is nonadaptive; next step is versioned deterministic routing and path coverage. |
| Launch optional ACT Science/Writing sections | missing | Current inventory has 7/40 Science questions and 20 unpublished Writing prompt drafts. |
| Cross-device attempt recovery | missing | Full-length runs currently persist locally; integrate the existing learner-record storage after the local workflow is verified. |
| Human-approved or empirically calibrated questions/scores | missing | 170 questions have independent-agent and AI-editorial review; 66 are legacy-unverified; no human-approved items or calibration data. |

## Release evidence and limits

- Current bank: 278 published fixed questions, 281 retained revisions (three retired), 278 families, 65 distinct stimuli, 149 stimulus-linked active questions.
- Review evidence: 170 independent-agent checked, 36 additional automated-solution checked, 206 AI-editorial reviewed, 66 legacy-unverified, six awaiting editorial review, zero human editorial approvals.
- Section counts: SAT Reading and Writing 60, SAT Math 44; ACT English 50, Math 45, Reading 36, optional Science 43.
- Current release forms: one nonadaptive SAT preview and one Enhanced ACT core preview, with an optional 40-question timed Science section. Twenty AI-editorial-reviewed Writing prompts are available as separate timed essays with rubric self-review. No official score estimates are provided.
- Procedural math: 76 candidate definitions remain in the source batches. Twelve curated families are published across 11 skills, with 1,200 representative instances checked against independent formulas. AI editorial review is recorded; human approval and empirical difficulty calibration remain outstanding. Generated practice is available in the library and matching skill-review actions.
- Verification for the procedural checkpoint includes focused formula and snapshot tests, TypeScript, a production server build, and desktop and mobile Chromium generated-practice recovery and review. Production deployment verification is tracked separately.

## Open-source implementation decision

See [the assessment research record](library-research.md#open-source-implementations) for licenses, deployment model, and per-project findings. Keep the existing Lycium Assessment/Practice infrastructure as the learner platform. Reuse QTI mapping selectively where interoperability is required; consider Numbas under Apache-2.0 as a reference or isolated math evaluator only after a concrete expression-grading gap is demonstrated. No external assessment-platform source has been copied or added as a dependency.

## Competitive maturity assessment

**Maturity: unassessed.** Desktop Chromium learner acceptance passes, but a rendered mobile/accessibility review and production deployment acceptance are still pending. References and workflow comparisons are documented in [the assessment research](library-research.md). Advancement requires responsive/accessibility review, honest content review labels, and production verification.

## Next work

1. Run browser acceptance for start, answer, flag, navigation, refresh recovery, module submission, completion report, question review, and targeted practice.
2. Deploy the nonadaptive forms after acceptance and verify the actual production routes and static question assets.
3. Expand the reviewed procedural release beyond 12 families and integrate generation into timed sections. Science now has 43 published questions and Writing has 20 AI-reviewed prompts.
4. Implement an explicitly approximate, versioned two-stage SAT routing simulation.
5. Expand human editorial review, then collect representative responses before considering calibrated scoring.

## Multipart checkpoint

Standalone assessment authoring and delivery support weighted numeric and choice parts, conditional follow-ups, and deterministic carried-forward method credit. The initial policy supports arithmetic with a constant operand. Human review and broader symbolic grading remain future work.

## External references

- [College Board Bluebook](https://bluebook.collegeboard.org/students/practice) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Official digital practice tests and test preview; benchmark full-length timed workflow, question navigation and honest practice-vs-official result distinctions. No test items copied.
- [ACT online prep](https://www.act.org/content/act/en/products-and-services/the-act/test-preparation/free-act-test-prep.html) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). ACT offers practice material and online sample questions; use as workflow reference for optional sections and correct timing without copying question content.
