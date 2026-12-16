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
