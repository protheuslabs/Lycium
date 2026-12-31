---
tool: life-dashboard
name: "Life Dashboard"
classification: utility
subject: "General"
route: /utilities/life-dashboard
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Life Dashboard

## Purpose and users

Keep a daily focus, three priorities, and an energy check-in visible alongside quick links to related tools.

## 2026-12-15 scoped refinement

Added completion checkboxes and a progress indicator for the three daily priorities. Dashboard state now waits for local-storage hydration; entries with a saved date from a previous day reset, while legacy undated state is retained once and migrated. Replaced scattered utility-specific styling with responsive theme-token cards and link tiles.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.


## 2026-12-27 scoped workflow improvement

Reference review (first-party docs, not hands-on competitor testing, 2026-12-27): [Todoist Today](https://www.todoist.com/help/todoist/get-started/plan-your-day-with-the-today-view-UVUXaiSs) — competitive workflow reference for daily task priorities; [Sunsama Tasks](https://help.sunsama.com/docs/getting-started/basics/task-basics/) — daily completion and midnight rollover reference; Sunsama rolls incomplete tasks forward, unlike Lycium's intentionally day-specific dashboard.

Blank priorities cannot be checked; editing a completed priority clears its completion. An open dashboard rolls forward at local midnight without relabeling yesterday’s work. No new history or sync; follows existing day-reset behavior. Test completion replacement and simulated local midnight/reload.

Implementation decision: small corrections to existing browser-local state, date fields, and export patterns; no upstream code or dependency reused. No rating changes. Acceptance: `e2e/dec27-workflow.spec.ts`; local combined browser verification pending.

## External references

- [Todoist](https://www.todoist.com/features) — competitive/workflow; Documents quick capture, recurring dates and reminders; emphasize fast entry, editable priorities and a daily reset with preserved history.
- [TickTick](https://ticktick.com/features) — competitive/visual; Documents lists, filters and calendar/task capture; prioritize a readable current-day status summary and navigation into related local tools.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## 2026-12-31 daily checkmark recovery

Existing Todoist and TickTick documentation supports predictable task completion workflows. Source showed bulk completion reset could not be reversed. Provide a single undo of that reset, invalidated by a priority change, manual completion edit or day rollover, so outdated checks never recover onto different tasks. Acceptance: complete, reset, undo, reset and edit a priority; stale undo disappears. Candidate regression: `e2e/dec31-focus.spec.ts`, hosted verification pending. Existing local state reused; no upstream dependency or source adoption or maturity change. Historical daily review remains a gap.
