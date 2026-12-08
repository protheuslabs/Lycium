---
tool: flashcards
name: "Flashcards"
classification: studio
subject: "Study"
route: /tools/flashcards
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Flashcards

## Purpose and users

Create study decks and practice recall. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Anki](https://apps.ankiweb.net/) — Study recall-rating scheduling, media support, and deck-scale workflows; compare scheduling behavior to Lycium’s existing FSRS implementation.
- [Quizlet flashcard study help](https://help.quizlet.com/hc/en-us/articles/360030988091-Studying-with-Flashcards) — Study card orientation, shuffle, keyboard/touch controls, and options; do not reproduce proprietary study modes without evaluating scope.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check due-session flow, scheduling explanation, and state recovery; improve one gap found in actual study use. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check daily workflow, state recovery, and accessible controls across compact and standalone contexts.
- **Correctness constraints:** Preserve learner data and deck identity; keep recall scheduling deterministic and explainable.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/flashcards.spec.ts`
- `apps/lycium-web/e2e/spaced-review.spec.ts`
- `apps/lycium-web/e2e/tools-landing.spec.ts`
- `apps/lycium-web/src/components/Flashcards/flashcardAgent.test.ts`
- `apps/lycium-web/src/components/Flashcards/flashcardDomain.test.ts`
- `apps/lycium-web/src/components/Flashcards/flashcardStorage.test.ts`
- `apps/lycium-web/src/components/Flashcards/spacedReview.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.
