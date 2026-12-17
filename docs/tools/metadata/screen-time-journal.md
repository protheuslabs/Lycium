---
tool: screen-time-journal
name: "Screen Time Journal"
classification: utility
subject: "Study & Teaching"
route: /utilities/screen-time-journal
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Screen Time Journal

## Purpose and users

Log time spent in apps or websites and review usage by category.

## 2026-12-15 scoped refinement

Added 7-day, 30-day, and all-time filters, category totals, and formula-safe CSV export. The date filters use local calendar-day boundaries. Reworked summary, entry form, and ledger for narrow layouts and theme-token consistency; local persistence waits for hydration.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 planner follow-up

Added inline corrections for app, category and duration. Category totals update from the saved entry.

Reference-only comparison with [ActivityWatch](https://github.com/ActivityWatch/activitywatch/tree/9e4ec6e0c28d21b333c6b3066fbfb644f75458f2), MPL-2.0. Category summaries inform the correction workflow. No code reused.

Verification: targeted desktop/mobile browser checks cover the updated workflow.
