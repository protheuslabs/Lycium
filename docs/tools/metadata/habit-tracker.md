---
tool: habit-tracker
name: "Habit Tracker"
classification: utility
subject: "Study & Teaching"
route: /utilities/habit-tracker
priority: high
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Habit Tracker

## External references

- [MDN: `Date`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date) — Local calendar date operations and date arithmetic used for daily check-in history.

## Existing capability audit

- Pomodoro already logs completed focus sessions and compares focus minutes against a configurable daily goal. Reuse this for study-time goals rather than adding a competing focus-goal counter.
- No existing utility stores daily habit check-ins or computes consecutive-day streaks.
- The shared utility registry, Quick Tools, date-aware local storage, and Lycium design tokens are reused.

## Product scope

Create named habits, record or undo a check-in for each of the last seven local calendar days, show current-week check-ins, and calculate the current consecutive-day streak. Data remains browser-local. Broader milestone goals are tracked separately from the existing Pomodoro focus-time goal.

## Acceptance evidence

- Deterministic tests for date keys, toggles, streak boundaries, weekly totals, and deletion.
- Playwright direct route, Quick Tools discovery, persistence, desktop/mobile layout, light/dark themes, and screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Four deterministic model tests pass. Playwright passed desktop and mobile for creating habits, recording and undoing date check-ins, showing streak/week summaries, persisting data after reload, and opening from Quick Tools. Rendered light/dark screenshots were inspected at desktop and mobile sizes. Pomodoro retains its existing daily focus-minute goal so the product does not create a duplicate study-time goal.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a monthly habit-completion heatmap, complementing the existing weekly history and streaks. 2026-12-08 — Added a rolling 35-day completion heatmap panel over existing check-in history with completed-day counts. Dated deterministic month-summary test passes and app TypeScript passes; direct route returns 200, but visual inspection remains pending until browser access is stable.

## 2026-12-16 study tracker refinement

- Added habit renaming while retaining historical check-ins.
- Habit names now open an inline editor with save and cancel actions.
- Verification — focused model tests, web typecheck, and desktop/mobile browser edit and reload tests passed.
