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

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.
