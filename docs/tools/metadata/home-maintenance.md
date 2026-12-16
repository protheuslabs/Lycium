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
