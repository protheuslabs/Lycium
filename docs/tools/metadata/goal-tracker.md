---
tool: goal-tracker
name: "Goal Tracker"
classification: utility
subject: "Study & Teaching"
route: /utilities/goal-tracker
priority: high
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Goal Tracker

## External references

- [MDN: `<progress>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/progress) — Native accessible progress element semantics.

## Existing capability audit

- Pomodoro logs session focus minutes against its daily goal; that remains the study-time goal model.
- Task Manager handles tasks, priorities, due dates, and checklists; it does not track outcome quantities.
- No utility stores a target quantity and current progress for broader study or personal goals.

## Product scope

Create browser-local measurable goals with a title, target, unit, optional due date, editable current progress, completion state, and progress indicator. Use Task Manager for the actions supporting a goal. Do not duplicate Pomodoro's focus-minute goal.

## Acceptance evidence

- Deterministic tests for validation, progress clamping, completion, and removal.
- Playwright direct route and Quick Tools, reload persistence, desktop/mobile, both themes, viewport bounds, and rendered screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Three deterministic model tests pass. Playwright passed desktop and mobile for goal creation, progress updates and completion, reload persistence, and Quick Tools discovery and popup bounds. Light/dark screenshots were reviewed at desktop and mobile widths. Pomodoro remains responsible for focus minutes; Task Manager handles actions and checklists.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add intermediate milestones that users can mark complete while working toward larger goals. 2026-12-08 — Added per-goal milestone management (add, complete, remove) with a dated deterministic test covering isolation from other goals, invalid input, and removal; app TypeScript passes. Direct route returns 200, but rendered inspection remains pending until browser access is stable.

## 2026-12-16 study tracker refinement

- Added goal editing for title, target, unit and due date while preserving milestones and clamping progress. Fixed milestone ID collisions after deletion.
- Goal editing now opens a compact inline form with save and cancel actions.
- Verification — focused model tests, web typecheck, and desktop/mobile browser edit and reload tests passed.
