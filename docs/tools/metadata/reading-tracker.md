---
tool: reading-tracker
name: "Reading Tracker"
classification: utility
subject: "Study & Teaching"
route: /utilities/reading-tracker
priority: high
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: 2026-12-15
---

# Reading Tracker

## User journey and scope

Keep a browser-local list of books, update the current page, and review completion progress. An optional finish date now shows the remaining daily page pace and indicates when the target date has passed.

## Existing capability audit

- The utility reuses its existing registry route and local-storage record format; the new `targetDate` field is optional so existing saved book records remain valid.
- The 2026-12-15 scoped pass adds a deadline-based pages-per-day estimate, an accessible progress indicator, clearer book progress rows, and a hydration guard preventing initial empty state from overwriting saved entries.
- It is independent of Library reading progress and does not synchronize reading locations with publication content.

## References

- [MDN: `<input type="date">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/date) — native date input behavior used for an optional target date; it does not verify a product workflow.

## Improvement history

2026-12-15 — Added optional target finish date and derived daily page pace, including completed and overdue states. Redesigned the form and book rows around progress bars, current-page controls, and concise pace guidance, with a narrow-container layout. Existing records without target dates remain supported. Rendered browser review and automated tests have not been performed for this scoped pass. Maturity remains unassessed.

## Remaining limits and next work

- No reading-session history, Library integration, reminders, or multi-device sync.
- Inspect populated standalone and Quick Tools views in light/dark themes and keyboard-only use before updating review status or maturity.

## 2026-12-16 scoped refinement

- Added inline editing of book titles, page counts and target dates.
- Placed editing controls within each responsive book card.
- Targeted ESLint checked; full TypeScript check was stopped under resource contention. Browser interaction remains unverified.


## External references

- [Bookly developer listing](https://apps.apple.com/us/app/bookly-book-tracker/id1085047737) (direct benchmark): page number, finish goals and progress. [BookLore EPUB reader docs](https://github.com/booklore-app/booklore-docs/blob/master/docs/readers/epub-reader.md) (workflow reference): progress stays attached to a book. Lycium remains manual and local; no reader import or tracking integration.

- [Goodreads Reading Challenge](https://www.goodreads.com/blog/show/3233-your-reading-challenge-goes-social?content_type=books) — **workflow; reviewed 2026-12-27.** Reading goals and progress; provide private completion milestones and retain book-specific progress.
- [StoryGraph](https://www.thestorygraph.com/) — **competitive; reviewed 2026-12-27.** Book tracking; compare progress and reading-history summaries rather than adding social features.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Blank totals silently became 100 pages. Validate a positive whole page count; keep book edits as an explicit draft with Save/Cancel instead of clamping persisted progress while users clear and replace page totals. Preserve book IDs and existing record shape.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Reference-only workflow research; BookLore is a much larger reader/server system, not an appropriate dependency for a form-state repair. No adoption or rights claim; reuse current local tracker model.


## 2026-12-29 workflow refinement

Correct daily planning to include today and the target date as available reading days (90 pages over three dates now 30/day), and reject blank/fractional progress instead of silently recording zero or partial pages. Existing Goodreads and StoryGraph workflow references support goal/progress tracking; BookLore remains reference-only. Source-level review, not account-based comparison. No code reuse. Unit acceptance in readingTrackerModel.test.ts; route acceptance in e2e/dec29-life.spec.ts. Existing local data preserved. Remaining: reading session history.

Quality dimensions: functional completeness, reliability, UI/UX. Existing reference coverage and local-only storage/privacy retained; no maturity change. Integrated desktop/mobile and production verification pending.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: Goodreads and StoryGraph goal/progress tracking, plus Bookly's page-count workflow; existing BookLore reference is reference-only. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Recover the last accidentally removed book with its stored page count, target date and former position. Separate All / In progress / Finished views use exact completion rather than rounded progress percentages and work alongside the title search, so users can focus on unfinished books without deleting completed reading history.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: No reading-session time history or Library integration.
