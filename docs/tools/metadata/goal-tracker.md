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

- [GoalsOnTrack](https://www.goalsontrack.com/features) (competitive, 2026-12-27): documents sub-goals and progress based on task counts, outcome or manual updates; distinguish measurable progress from completed checklist steps.
- [Strides](https://stridesapp.com/faq.html) (competitive/workflow, 2026-12-27): documents target deadlines and milestone dates; show progress relative to target and deadline without implying forecast precision.
- [Todoist project management](https://www.todoist.com/project-management) (workflow, 2026-12-27): organizes goals through projects, tasks, subtasks and different list/board/calendar views; associate actions with milestones and support a focused next-action list.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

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

## 2026-12-25 reference-backed workflow refinement

Software references (first-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied):

- [Asana Goals](https://help.asana.com/s/article/get-started-with-asana-goals) — Help describes filtering all, open and closed goals.
- [ClickUp Goals](https://help.clickup.com/hc/en-us/articles/6325733579671-Create-a-Goal) — Help describes measurable targets and progress tracking.
- [Todoist Productivity](https://www.todoist.com/help/todoist/features/use-the-productivity-view-in-todoist-6S63uAa9) — Help describes goal progress and completed work views.

**Active and achieved goal views.** Previously every goal crowded one list. Add All / Active / Complete filters using the existing exact completion model; re-opening a completed goal immediately moves it into the active view without removing milestones or past data. Default remains All.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.


## 2026-12-29 workflow refinement

A nearly achieved goal (999/1000) now displays 99% until truly complete; clearing the numeric progress field no longer silently resets saved progress, while explicit zero remains valid. Existing Asana/ClickUp measurable-target references inform accurate completion feedback. Existing model reused; no code copied/dependencies adopted. Unit acceptance in goalModel.test.ts; route acceptance in e2e/dec29-life.spec.ts. Remaining: progress history.

Quality dimensions: functional completeness, reliability, UI/UX. Existing reference coverage and local-only storage/privacy retained; no maturity change. Integrated desktop/mobile and production verification pending.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: GoalsOnTrack and ClickUp documented goal/milestone workflows and Todoist task hierarchy; existing reference floor met. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Previously removal erased the complete goal and milestone history without an in-session recovery path. Restore the last removed goal at its original position, including progress and milestones, without undoing unrelated changes. The collapsed milestone summary now shows completed/total milestones separately from measured outcome progress, so it remains useful without opening every goal.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: Progress history and cross-device continuity are still out of scope.
