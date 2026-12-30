---
tool: priority-matrix
name: "Priority Matrix"
classification: utility
subject: "Study & Teaching"
route: /utilities/priority-matrix
priority: high
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: 2026-12-30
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


## External references

- [Todoist Eisenhower matrix](https://www.todoist.com/productivity-methods/eisenhower-matrix) (competitive workflow): edit priority and use filtered tasks; [Todoist task editing](https://www.todoist.com/help/todoist/features/introduction-to-tasks-080OAXric) (workflow). Local-only scope retained.

- [Amazing Marvin Eisenhower Matrix](https://help.amazingmarvin.com/en/articles/3750593-eisenhower-matrix) — **competitive; reviewed 2026-12-27.** Quadrant view within task lists; ensure reclassification preserves existing task state.
- [TickTick](https://help.ticktick.com/articles/7054286604315131904) — **competitive; reviewed 2026-12-27.** Importance/urgency classification; keep quadrant definitions and completion visibility clear.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Users could only delete/recreate tasks to correct their names; add inline rename retaining completion and quadrant. Consecutive Clear completed actions previously replaced the undo list; preserve all pending cleared tasks until undo.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Routine local list mutations using existing React state and controls. No source code copied or new dependency; richer task management is out of scope.

## 2026-12-30 scoped workflow pass

Restore the last individually deleted task to its original list position and quadrant, retaining completion and any later edits. Todoist and TickTick task lifecycle references; existing undo-clear action retained. Existing internal download/state primitives reused; references reviewed previously via first-party documentation, no new competitor hands-on claim, new dependencies or upstream code copied. Added targeted desktop/mobile synthetic acceptance in `e2e/dec30-business.spec.ts`; shared model tests in `dec30BusinessModel.test.ts`. Integrated build and release verification pending; no rating or maturity promotion.
