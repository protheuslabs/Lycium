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

- [Habitica](https://habitica.com/static/faq) (competitive, 2026-12-27): distinguishes habits, daily tasks and one-time tasks; keep recurring check-ins conceptually separate from checklist completion.
- [Loop Habit Tracker](https://play.google.com/store/apps/details?gl=US&hl=US&id=org.isoron.uhabits) (competitive/workflow, 2026-12-27): developer listing describes habit progress surviving occasional missed days; distinguish historical completion rate from current streak.
- [Streaks](https://streaks.app/) (workflow, 2026-12-27): documents configurable schedules and progress statistics; support non-due days without marking them missed when flexible frequency is introduced.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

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

## 2026-12-25 reference-backed workflow refinement

Software references (first-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied):

- [Loop Habit Tracker FAQ](https://github.com/iSoron/uhabits/discussions/689) — Maintainer FAQ describes editing past-day calendar checkmarks.
- [Streak](https://github.com/InlitX/streak/blob/main/README.md) — README documents filling past days and swiping the week strip back in time.
- [Streaks](https://streaksapp.com/) — Product documentation describes daily check-ins, streaks and statistics.

**Historical daily check-in editing and visible-range totals.** Previously only the last seven days were editable, and the visible rolling week did not match the calendar-week count. Navigate prior seven-day windows, return to today, and show the completion count for the displayed dates while retaining current streak semantics. Existing date-key model and storage reused. No future windows.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.

## 2026-12-28 historical progress accuracy

Existing Loop/Streaks references emphasize historical progress rather than future missed days. Source review found the 35-day heatmap ended at the end of the current month, omitting genuine previous check-ins early in the month and showing future dates. The heatmap now ends on today's local date, with dated tile descriptions and an unchanged 35-day trailing window. Deterministic model coverage and a clock-controlled route regression in `e2e/dec28-life.spec.ts` verify the early-month scenario. Browser-local only; no external code reuse. Next: evaluate flexible cadence. Maturity unchanged.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: Loop's documented historical tracking, Streaks history/statistics and Habitica's recurring check-ins; existing references suffice. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Accidental deletion previously lost every historic checkmark; restore the last removed habit at its original position with history intact. The monthly detail now reports the best historical calendar streak separately from the current streak (new gaps do not erase the user's record); duplicate or future check-ins do not inflate it.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: Flexible schedules and synchronization remain future work.
