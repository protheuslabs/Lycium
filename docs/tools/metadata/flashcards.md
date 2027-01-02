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

- [Quizlet Write mode](https://help.quizlet.com/hc/en-us/articles/360030990531-Studying-with-Write-mode) (workflow, 2026-12-14): an explicit unknown-answer control reveals the solution rather than requiring invented text; missed prompts return for another pass. Preserve Lycium's explicit self-grading rather than importing Quizlet's grading logic.
- [Anki typed-answer comparison](https://docs.ankiweb.net/manual/templates/fields#checking-your-answer) (interaction, 2026-12-14): shows the learner's response alongside the expected answer, with the grade still decided by the learner. Keep Lycium's multiline response visible next to the revealed card.

- [RemNote Flashcard Basics](https://help.remnote.com/en/articles/8663109-flashcard-basics) (competitive/workflow, 2026-12-27): authors cards inline in notes and offers cloze and bidirectional types; make note-to-deck authoring and preview efficient without copying syntax.
- [Brainscape study workflow](https://brainscape.zendesk.com/hc/en-us/articles/17773783760141-Everything-you-need-to-know-to-study-effectively-in-Brainscape) (competitive, 2026-12-27): reveals answer then records confidence on a five-point scale; benchmark concise review feedback and rating explanations against Lycium’s existing FSRS semantics.
- [Mochi cards](https://www.mochi.cards/docs/cards/) (competitive/workflow, 2026-12-27): supports formatted Markdown, links, tags and multiple card sides; test rich card rendering and safe portable formats before extending authoring.

### Additional flagship benchmarks — 2026-12-28

- [Knowt spaced repetition](https://help.knowt.com/en/articles/10714645-how-do-i-use-spaced-repetition-mode) — **direct competitive/workflow**, students: configure daily new-card volume and select a study mode before starting; rate responses Again/Hard/Good/Easy. Benchmark how quickly learners reach a correctly scoped practice session and understand what will be reviewed. Do not replace FSRS with manual fixed intervals.
- [Mnemosyne getting started](https://mnemosyne-proj.org/help/getting-started.php) — **competitive/workflow**, self-directed learners: scheduled-review counter, limited introductions of new cards, recovery after missed study days and correction of grading mistakes. Prioritize graceful overdue workload and clear distinction between new and scheduled cards. Desktop scheduler semantics need not match FSRS.
- [StudySmarter flashcards](https://www.studysmarter.co.uk/features/flashcards/) — **competitive/workflow**, exam-focused learners: alternate recall modes, study plan and daily review workload tied to exam preparation. Compare date-focused planning and progress visibility without requiring cloud AI, account creation or unverified claims about retention.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Open-Source Implementations

- [Anki](https://github.com/ankitects/anki/tree/2f4046bf069d729c3ca9607769e57045b29647f1), reviewed Dec 14, reference only. [Repository license](https://github.com/ankitects/anki/blob/2f4046bf069d729c3ca9607769e57045b29647f1/LICENSE) is AGPL-3.0-or-later overall, with file-specific exceptions. The [Rust comparison module and embedded tests](https://github.com/ankitects/anki/blob/2f4046bf069d729c3ca9607769e57045b29647f1/rslib/src/typeanswer.rs) normalize text and return highlighted HTML. It's coupled to Anki's Rust text stack; reuse would add a browser port and require separate license and dependency review. No code, assets, or dependencies are reused. The existing React card and answer matcher cover the interaction without that port.

## Prioritized comparative workflow checks — 2026-12-28

Source inspection at main `26d690e` and new first-party documentation review, not live competitor testing. The quality record remains unevaluated. Retain scheduler and local deck identity; reuse shared speech service and existing flashcard storage/import models.

1. **Essential daily review (Anki/Knowt/Mnemosyne):** in `spacedReview.ts`, `SpacedReviewPanel.tsx` and `spacedReview.test.ts`, seed overdue, future and new cards. Verify correct due counts, interval preview and selected grade update the intended card exactly once, and refresh preserves the recorded review. Check a missed-day scenario, distinguish typing practice/retries from actual FSRS grades, and compare daily review clarity at phone/desktop widths using `spaced-review.spec.ts`.
2. **Essential data and recovery (Quizlet/Mochi):** create a multilingual, multiline deck; import a CSV with quoted delimiters; edit an existing answer and perform filtered bulk replacement, then export and restore a native backup. Verify deck/card IDs, review schedule and history remain intact (`flashcardImport.ts`, `flashcardBulkEdit.ts`, `flashcardBackup.ts`, `flashcardStorage.test.ts`). Make a distinct warning if a selected import/format cannot retain review metadata.
3. **Common study workflow (StudySmarter/RemNote/Knowt):** use `FlashcardStudy.tsx`, `flashcardSession.ts` and `flashcards.spec.ts` to verify selected mode/filter, visible submitted-vs-expected response, deliberate reveal and targeted missed-card retry. Focus and mobile scrolling should not prevent answer grading, and completion summary must match actual cards reviewed. Only consider a date-based study planner after mapping it to existing spaced-review data and proving the existing session workflow.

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

- **2026-12-14 — Typed recall feedback.** Retain the submitted response after revealing the card, and allow an explicit “I don’t know” reveal without entering filler. Grades and the existing missed-card retry remain learner-controlled. Extended browser coverage retains the original pH retry assertion through the current prompt element and checks both feedback paths. Production verification pending.

- **2026-12-08 — Deck management, Learn mode, and optional neural pronunciation.** Actual desktop and mobile review showed the deck picker needed compact grid browsing and clearer actions, while the study path needed a typed-answer loop. Added list/grid deck browsing with card totals, FSRS due counts and direct Study/Edit actions; Learn mode normalizes typed text, checks before reveal and queues missed cards for one targeted pass without changing FSRS scheduling; added opt-in Kokoro voices through the shared speech service, lazy generation, and a 12-item temporary in-memory audio URL cache. Browser speech remains the default until neural mode is explicitly enabled. Evidence: desktop browser interaction verified grid/list switching, counts, Study action, wrong-answer feedback, targeted retry and completion; 390px render verified the mobile deck picker and a now-stacked Flashcards header. A visually found absolute-title collision was fixed in a Flashcards-scoped mobile override. All 577 web unit tests, TypeScript, the 77-tool metadata parity check, and `git diff --check` pass. The Playwright runner cannot bind its configured `127.0.0.1:5001` web server (`listen EPERM`); equivalent primary flows were checked in the running browser, but automated browser tests did not execute. Kokoro’s model was not downloaded or acoustically evaluated in this pass; the verified acceptance is that it stays opt-in and lazy, not that pronunciation quality was validated. Next: evaluate actual Kokoro pronunciation/performance on sample cards and continue remaining first-cycle items.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Deck management redesign — Improve deck browsing with a list/grid toggle, card counts, due-review indicators and clearer study actions.
- [x] Learn mode — Add typed-answer practice followed by targeted repetition of incorrect answers. Reuse the existing study and scheduling models.
- [x] Neural pronunciation — Integrate the shared speech service as an optional pronunciation source rather than relying entirely on stock browser voices. Generate audio lazily and cache it.


## 2026-12-17 portfolio consolidation

Existing import supports CSV/TSV and duplicate detection. Further bulk editing remains to be verified.

## 2026-12-17 bulk editing

Added case-sensitive find/replace across filtered cards, retaining IDs and review schedules. Empty card sides are skipped.

## 2026-12-20 spreadsheet upload recovery

- File uploads now respect “Skip first row,” including unfamiliar header labels. If the expected separator fails, the existing two-column parser accepts an unambiguous comma, tab, or semicolon alternative and updates the visible separator. If no alternative or multiple alternatives fit, the app leaves the error and controls available for correction. Known header matching, quote escapes, multiline cards, duplicates, file caps, and local deck persistence remain in place.
- Documentation references: [Anki text import](https://docs.ankiweb.net/importing/text-files.html) (separator choices); [Quizlet content imports](https://help.quizlet.com/hc/en-us/articles/360029977151-Creating-sets-by-importing-content) (delimited term/definition pairing); [Brainscape file imports](https://brainscape.zendesk.com/hc/en-us/articles/115002369931-How-do-I-import-various-files-to-create-flashcards) (file-to-deck workflow); [RFC 4180](https://datatracker.ietf.org/doc/html/rfc4180) (optional headers and quoted fields); [W3C tabular data model](https://www.w3.org/TR/tabular-data-model/) (delimiter and header dialects). These are references, not signed-in comparisons or imported code.
- Reused the existing Flashcards parser and storage paths. No dependency, migration, or maturity change. The synthetic regression covers an uploaded semicolon file with a custom header and a multiline answer saved to the deck. Excel workbook imports remain out of scope.

## 2027-01-02 import race protection

Anki's existing deck import and preview references motivate confidence that the preview matches the learner's latest selection. Source review found an earlier asynchronous file read could replace a newer paste, explicit preview or separator/header change. Revision guard invalidates stale completed or rejected reads as users edit newer import intent; preserves existing parser, scheduling and local storage. The pinned existing Anki reference remains reference-only; no upstream source or dependency adopted. Browser regression delays the old read until a newer preview is visible. Final verification belongs to release validation; no new competitive assessment.
