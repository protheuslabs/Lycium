---
tool: practice
name: "Practice Studio"
classification: studio
subject: "Learning"
route: /tools/practice
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Practice Studio

## Purpose and users

Build focused practice sessions. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Khan Academy](https://www.khanacademy.org/) — Study topic sequencing, worked practice, feedback, and prerequisite navigation; compare against Lycium’s explicit course and practice models.
- [Quizlet flashcard study help](https://help.quizlet.com/hc/en-us/articles/360030988091-Studying-with-Flashcards) — Study card orientation, shuffle, keyboard/touch controls, and options; do not reproduce proprietary study modes without evaluating scope.

- [Anki](https://docs.ankiweb.net/manual/studying) — **competitive workflow; reviewed 2026-12-27.** Deck study and scheduling; distinguish recall status from correctness and use purposeful repetition.
- [Moodle Quiz](https://docs.moodle.org/405/en/Quiz) — **competitive; reviewed 2026-12-27.** Question banks, attempts, feedback and review; show attempt state and explanatory feedback.
- [IXL SmartScore](https://www.ixl.com/help-center/article/1272663) — **workflow; reviewed 2026-12-27.** Reassesses skill progress using answers and recommends intermediate milestones; compare progress cues without reproducing its proprietary scoring algorithm.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

- [STACK potential response trees](https://docs.stack-assessment.org/en/Authoring/Potential_response_trees/) — Technical and competitive workflow reference for mathematics authors: deterministic response-specific feedback trees and separate inputs/marking logic. Compare transparent diagnoses and partial reasoning, not server-side symbolic processing parity.
- [ASSISTments practice vs test mode](https://www.assistments.org/individual-resource/enabling-test-mode) — Competitive educational workflow: guided immediate feedback and repeated attempts, contrasted with unsupported assessment mode. Benchmark visible mode and hint state rather than conflating practice completion with exam mastery.
- [WeBWorK getting started](https://webwork.maa.org/pdfs/webwork_getting_started.pdf) — Competitive homework workflow: individualized variants and immediate answer feedback with opportunities to correct mistakes. Compare deterministic variant retries and invalid-input recovery for quantitative work.
- [H5P Question Set](https://h5p.org/tutorial-question-set) — Interaction/authoring reference: heterogeneous question types within a sequence and configurable result screen. Compare clear progress and session-end review, without adding unnecessary authoring types.

### Implementation-aware comparison (2026-12-28)

Nine distinct products, covering deterministic math practice, guided feedback and study/quiz workflows. New references based on first-party public documentation, not hands-on execution. Quality profile remains unevaluated; primitive-value assessment is separately low confidence. No rating change.

| Workflow | Source observation (not runtime verification) | Benchmark and proposed acceptance |
| --- | --- | --- |
| P1: Correct, deterministic answer validation | `practiceEngine.ts` generates seeded legacy and conversion problems, progressive hints, answer checks; `conversionRuntime.ts`, `expressionValidation.ts`, `interactionValidation.ts` contain specialized checks | STACK/WeBWorK: repeat same skill/seed with equivalent valid work, invalid syntax and wrong dimensional unit; grade correct equivalents consistently and distinguish invalid input from wrong answer. Extend practiceEngine.test.ts, conversionRuntime.test.ts and expressionValidation.test.ts with held-out fixtures. Do not silently accept claims of symbolic equivalence beyond declared scope. |
| P1: Resume and retry | `practiceSession.ts` serializes state and exact skill/seed missed queue; `PracticeWorkspace.tsx` uses local session plus authenticated learner-record repository | Moodle/ASSISTments: start guided session, reveal hint, make error, refresh, complete and retry identical missed item; verify attempts and hints aren't lost or counted twice; distinguish local recovery from authenticated sync. Extend practiceSession.test.ts and learner-pages.spec.ts with deterministic, privacy-safe fixtures. |
| P2: Diagnostic feedback and navigation | Existing practice history groups missed concepts by topic/category and supports cumulative hints | STACK/Khan/IXL: compare wrong-equation, unit-cancellation, arithmetic and invalid-entry feedback with useful next action. Verify skip and retry semantics, touch/keyboard focus and feedback announcement at narrow viewport; display whether assistance was used, not an unsupported mastery estimate. Existing PracticeInteraction.tsx and PracticeWorkspace.tsx are the candidate surfaces; broader diagnostic taxonomy requires authored evidence. |

Reuse first: keep practice engine, typed conversion/validation and seed manifests. Shared assessment attempt model SVC-13 provides revision-pinned seeded question assembly and timing, useful reference for common deterministic attempt primitives rather than inventing duplicate grading logic; SVC-09 artifact handoff lists Practice as queued, not implemented. Learner platform behavior unchanged.

## Open-Source Implementations

- **STACK / Moodle question type** — [source repository](https://github.com/maths/moodle-qtype_stack), reviewed commit `0197b1406fd37f5faf6374677a4753fdccfaa68a` (repository head returned during review). [Pinned GNU GPL v3 text](https://github.com/maths/moodle-qtype_stack/blob/0197b1406fd37f5faf6374677a4753fdccfaa68a/COPYING.txt). Commercial use is permitted subject to GPL obligations, including preservation of notices and provision of corresponding source/licensing upon covered distribution; do not assume code can be combined with Lycium under its present licensing. Candidate locations: [response tree model](https://github.com/maths/moodle-qtype_stack/blob/0197b1406fd37f5faf6374677a4753fdccfaa68a/stack/prt.class.php), `stack/answertest/controller.class.php`, `stack/questiontest.php`; tests `tests/prt_test.php` and `tests/answertest_general_fixtures_test.php`. Study authored diagnostics, evaluator separation and answer-case fixtures at the behavioral/specification level.
- **Integration decision:** reference-only. No selective copying, fork or direct dependency now: Moodle/PHP and Maxima execution assumptions are not evidence of safe browser-local execution; full integration would introduce server/platform dependencies and risks beyond the current guided practice need. Relevant dependency license chain, security isolation, maintenance, browser compatibility and deployment costs remain unverified. Compare independent behavioral fixtures against the current TS implementation; any later adoption requires license compatibility review, provenance, upstream synchronization and maintenance/security monitoring. No code copied or dependency registered.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check feedback quality, progress recovery, and learner navigation; improve one gap found in a real practice flow. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check practice flow, response feedback, state persistence, and keyboard/mobile interaction.
- **Correctness constraints:** Make assessment, feedback, and persistence behavior explicit; distinguish local progress from cross-device sync.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/learner-pages-additional.spec.ts`
- `apps/lycium-web/e2e/learner-pages.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/reader-overhaul.spec.ts`
- `apps/lycium-web/src/components/CourseCatalog/catalogSearch.test.ts`
- `apps/lycium-web/src/components/Practice/domainFunctions.test.ts`
- `apps/lycium-web/src/components/Practice/practiceEngine.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`
- `apps/lycium-web/src/runtime/supabaseEducationalArtifactRepository.test.ts`
- `apps/lycium-web/src/runtime/supabaseLearnerRecordsRepository.test.ts`
- `apps/lycium-web/src/utils/coursePresentation.test.ts`
- `apps/lycium-web/src/utils/learningLibrary.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08: Added cumulative, deterministic staged hints for legacy and authored problems, plus session-end missed-concept groups that retry the exact saved skill/seed queue. Refined the problem workspace with a clear “Your work” area and a lighter distinct surface. Verified a live guided session revealed both hints, recorded an incorrect equation choice, grouped the missed concept, and retried the identical generated problem; deterministic hint/session tests passed, TypeScript passed, and desktop/mobile renders were reviewed with no 375px horizontal overflow. Remaining limit: concept grouping uses authored topic/category and retry repeats the same generated values; broader diagnostic classification needs richer error taxonomy.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Progressive hints — Add deterministic, staged hints that guide students through solving a problem without immediately revealing the answer.
- [x] Mistake review — At the end of a session, group missed problems by concept or error type and offer a targeted retry session.
- [x] Practice workspace refinement — Give the problem, answer interaction and working area distinct visual roles. Reduce unnecessary containers and secondary controls.
