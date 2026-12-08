---
tool: timeboxing-planner
name: "Timeboxing Planner"
classification: utility
subject: "Study & Teaching"
route: /utilities/timeboxing-planner
priority: high
review_status: reviewed
last_substantive_review: 2026-12-08
---

# Timeboxing Planner

## External references

- [MDN: `<input type="time">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/time) — Native local time input semantics and browser behavior.

## Existing capability audit

- Lycium has a Pomodoro timer and session scoped focus tasks, but no calendar integration or automatic task scheduling.
- The registry contains no calendar/scheduling utility, and no calendar or date-planning package is installed.
- Reuse the existing utility route, Quick Tools, design tokens, and browser storage.
- The 2026-12-08 visual audit confirmed a form plus plain agenda, with no spatial view or block editing. A proportional 24-hour timeline now renders the saved blocks; blocks support pointer dragging in 15-minute increments and accessible 15-minute earlier/later actions, with collision and day-boundary checks in the existing model.

## Product scope

Create daily blocks with a title and start/end time, reject overlapping blocks on the same date, mark work complete, and persist entries locally. This initial utility is not a semester calendar and does not synchronize with courses, the Task Manager, or Pomodoro.

## Acceptance evidence

- Deterministic tests for time parsing, overlap handling, sorting, date filtering, completion, and deletion.
- Playwright direct route and Quick Tools discovery, persistence, desktop/mobile layout, light/dark themes, and screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Three deterministic model tests pass. Playwright passed desktop and mobile for direct-route and Quick Tools use, overlap rejection, completion, selected-day and block persistence, and popup bounds. Screenshots were inspected in light and dark themes at desktop and mobile widths. The full repo typecheck has unrelated current errors in lecture narration and embedded application files; no diagnostics point to this utility.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Replace the primary list-based scheduling experience with an interactive vertical daily calendar. Verified proportional placement, drag and keyboard movement, overlap and day-boundary rejection, and desktop/mobile presentation in the direct route.

## Design reference review — 2026-12-08

- [Sunsama timeboxing guide](https://help.sunsama.com/docs/usage-guides/timeboxing/) describes placing tasks on a calendar to reserve time. The accessible product workspace required login, so interaction research used its official help documentation rather than asserting a live interface review.
- Lycium keeps the local day schedule and overlap invariant, adds proportional placement and direct movement, and does not claim calendar integration or auto-scheduling. Desktop/mobile browser regressions passed; model tests cover move duration and overlap/boundary rejection. The route retains locally persisted entries.
