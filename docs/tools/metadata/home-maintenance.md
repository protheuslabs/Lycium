---
tool: home-maintenance
name: "Home Maintenance Tracker"
classification: utility
subject: "General"
route: /utilities/home-maintenance
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Home Maintenance Tracker

## Purpose and users

Track recurring home or dorm maintenance tasks with a last-completed date and interval-based next due date.

## 2026-12-15 scoped refinement

Added CSV export of task intervals, completion dates, next due dates, and due status. Date-only calculations now use calendar-day arithmetic rather than local elapsed milliseconds. Guarded persistence until saved tasks load, and replaced one-off utility classes with a responsive Lycium-themed schedule and distinct overdue/due states.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 cleanup follow-up

Added inline schedule editing for task names, intervals and completion dates. The next due date recalculates after saving.

[Home Upkeep](https://github.com/tonyroberts/home-upkeep/tree/efdbe4266071e0ca7dc5c535f8868ccaed1a1569) uses completion-based recurrence (GPL-3.0). Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.
