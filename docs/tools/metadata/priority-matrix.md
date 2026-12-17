---
tool: priority-matrix
name: "Priority Matrix"
classification: utility
subject: "Study & Teaching"
route: /utilities/priority-matrix
priority: high
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: 2026-12-15
---

# Priority Matrix

## User journey and scope

Capture a task, classify it into one of four urgency/importance quadrants, move it when priorities change, mark it complete, and remove it. Tasks remain browser-local. This is a lightweight personal triage tool, not a shared project board or calendar.

## Existing capability audit

- The utility uses the existing registry route, Quick Tools component, browser `localStorage`, and shared Lycium tokens.
- The 2026-12-15 scoped pass adds explicit quadrant reassignment after task creation, open/completed counts, clearer quadrant hierarchy, and a hydration guard so the initial empty React state does not overwrite saved tasks before local data loads.
- It does not synchronize with Task Manager, Academic Planner, or external services.

## References

- [MDN: `<select>` element](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/select) — implementation reference for a native, keyboard-accessible task reassignment control; product comparison was not performed.

## Improvement history

2026-12-15 — Added per-task quadrant reassignment and hydration-safe local persistence. The board now shows open counts and completed totals, uses quadrant-specific visual accents and clearer task rows, and adapts its task controls to narrow containers. Rendered browser review and automated tests have not been performed for this scoped pass. Maturity remains unassessed.

## Remaining limits and next work

- Tasks have no due dates, collaboration, recurring rules, or cross-tool synchronization.
- Inspect the populated standalone and Quick Tools views in light/dark themes and keyboard-only use before updating the review status or maturity.

## 2026-12-16 scoped refinement

- Added completed-task filtering and reversible clearing of completed tasks.
- Grouped compact filter and recovery controls with the task summary.
- Targeted ESLint checked; full TypeScript check was stopped under resource contention. Browser interaction remains unverified.
