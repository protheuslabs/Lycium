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
