---
tool: timeboxing-planner
name: "Timeboxing Planner"
classification: utility
subject: "Study & Teaching"
route: /utilities/timeboxing-planner
priority: high
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Timeboxing Planner

## External references

- [MDN: `<input type="time">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/time) — Native local time input semantics and browser behavior.

## Existing capability audit

- Lycium has a Pomodoro timer and session scoped focus tasks, but no daily schedule or time block editing.
- The registry contains no calendar/scheduling utility, and no calendar or date-planning package is installed.
- Reuse the existing utility route, Quick Tools, design tokens, and browser storage.

## Product scope

Create daily blocks with a title and start/end time, reject overlapping blocks on the same date, mark work complete, and persist entries locally. This initial utility is not a semester calendar and does not synchronize with courses, the Task Manager, or Pomodoro.

## Acceptance evidence

- Deterministic tests for time parsing, overlap handling, sorting, date filtering, completion, and deletion.
- Playwright direct route and Quick Tools discovery, persistence, desktop/mobile layout, light/dark themes, and screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Three deterministic model tests pass. Playwright passed desktop and mobile for direct-route and Quick Tools use, overlap rejection, completion, selected-day and block persistence, and popup bounds. Screenshots were inspected in light and dark themes at desktop and mobile widths. The full repo typecheck has unrelated current errors in lecture narration and embedded application files; no diagnostics point to this utility.
