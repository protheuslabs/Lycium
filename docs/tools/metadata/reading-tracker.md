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
