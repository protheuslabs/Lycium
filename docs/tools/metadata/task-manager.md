---
tool: task-manager
name: "Task Manager"
classification: utility
subject: "Study & Teaching"
route: /utilities/task-manager
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Task Manager

## External references

- [Todoist’s Eisenhower Matrix guide](https://www.todoist.com/productivity-methods/eisenhower-matrix) — Reference the distinction between urgency and importance and the four-quadrant workflow; do not copy branding or require a Todoist account.

## Existing capability audit

- The shared registry has no standalone task, checklist, or planning utility.
- Pomodoro contains a separate focus-session task list, but it has no general lists, due dates, checklist items, or priority/matrix views.
- The web app has no installed task-board or date-planning library suitable for reusing here; the first version uses the existing utility shell and browser storage.

## Product scope

One browser-local Task Manager for to-do tasks, user-named lists, checklist items, priority, due dates, and a List/Eisenhower view switch. The Eisenhower layout uses each task’s Urgent and Important flags. No separate checklist or matrix utility is registered.

## Constraints

- Preserve tasks locally across refreshes and internal route changes; no sign-in is required.
- Keep task creation and completion usable by keyboard and touch.
- Use existing utility routes, Quick Tools, site tokens, and registry metadata.
- Do not imply that tasks are synchronized to a course, calendar, or Pomodoro until a shared integration is implemented.

## Acceptance evidence

- Deterministic model tests for CRUD, lists, checklists, filtering, and all four matrix quadrants.
- Direct-route and Quick Tools browser interaction, local persistence, desktop/mobile layout, light/dark themes, and rendered screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Four deterministic model tests pass. Playwright passed on desktop and mobile through the direct route and Quick Tools, covering list/task/checklist creation, Eisenhower placement, reload persistence, popup viewport bounds, and horizontal overflow. The reviewer inspected full-page screenshots in both light and dark themes at 1280px and 412px widths. TypeScript and the registry metadata parity checker pass (66 tools). Browser storage remains local to this device; Pomodoro tasks are not synchronized.
