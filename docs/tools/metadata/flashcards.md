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

- **2026-12-08 — Deck management, Learn mode, and optional neural pronunciation.** Actual desktop and mobile review showed the deck picker needed compact grid browsing and clearer actions, while the study path needed a typed-answer loop. Added list/grid deck browsing with card totals, FSRS due counts and direct Study/Edit actions; Learn mode normalizes typed text, checks before reveal and queues missed cards for one targeted pass without changing FSRS scheduling; added opt-in Kokoro voices through the shared speech service, lazy generation, and a 12-item temporary in-memory audio URL cache. Browser speech remains the default until neural mode is explicitly enabled. Evidence: desktop browser interaction verified grid/list switching, counts, Study action, wrong-answer feedback, targeted retry and completion; 390px render verified the mobile deck picker and a now-stacked Flashcards header. A visually found absolute-title collision was fixed in a Flashcards-scoped mobile override. All 577 web unit tests, TypeScript, the 77-tool metadata parity check, and `git diff --check` pass. The Playwright runner cannot bind its configured `127.0.0.1:5001` web server (`listen EPERM`); equivalent primary flows were checked in the running browser, but automated browser tests did not execute. Kokoro’s model was not downloaded or acoustically evaluated in this pass; the verified acceptance is that it stays opt-in and lazy, not that pronunciation quality was validated. Next: evaluate actual Kokoro pronunciation/performance on sample cards and continue remaining first-cycle items.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Deck management redesign — Improve deck browsing with a list/grid toggle, card counts, due-review indicators and clearer study actions.
- [x] Learn mode — Add typed-answer practice followed by targeted repetition of incorrect answers. Reuse the existing study and scheduling models.
- [x] Neural pronunciation — Integrate the shared speech service as an optional pronunciation source rather than relying entirely on stock browser voices. Generate audio lazily and cache it.
