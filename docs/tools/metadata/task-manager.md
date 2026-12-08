---
tool: task-manager
name: "Task Manager"
classification: utility
subject: "Study & Teaching"
route: /utilities/task-manager
priority: flagship-candidate
review_status: reviewed
maturity: unassessed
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

One browser-local Task Manager for to-do tasks, user-named lists, checklist items, priority, due dates, and List/Eisenhower/Kanban views. The Eisenhower layout uses each task’s Urgent and Important flags. The Kanban view uses To do, In progress, and Done stages and supports keyboard/touch stage changes. No separate checklist, matrix, or Kanban utility is registered.

## Constraints

- Preserve tasks locally across refreshes and internal route changes; no sign-in is required.
- Keep task creation and completion usable by keyboard and touch.
- Use existing utility routes, Quick Tools, site tokens, and registry metadata.
- Do not imply that tasks are synchronized to a course, calendar, or Pomodoro until a shared integration is implemented.

## Acceptance evidence

- Deterministic model tests for CRUD, lists, checklists, filtering, all four matrix quadrants, stage migration, and board transitions.
- Direct-route and Quick Tools browser interaction, local persistence, desktop/mobile layout, light/dark themes, and rendered screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Five deterministic model tests pass. Playwright passed on desktop and mobile through the direct route and Quick Tools, covering list/task/checklist creation, Eisenhower placement, Kanban stage selection and transitions, migration of legacy tasks, reload persistence, popup viewport bounds, and horizontal overflow. Full-page screenshots were inspected in light and dark themes at desktop and mobile widths. Registry metadata parity verifies 71 tools. Browser storage remains local to this device; Pomodoro tasks are not synchronized.

Kanban improvement (2026-12-07): added To do, In progress, and Done stages within the existing Task Manager. Legacy completion state migrates into stages, and stage movement keeps the existing `done` field compatible with task filters and completion controls.

Workspace layout pilot (2026-12-07): a rendered narrow standalone view showed an outer card around the already surfaced multi-view task workspace and a narrow fixed workspace width. Removed that outer card framing and allowed a wider standalone workspace; on wide containers the creation form now presents task fields on one row. Mobile retains its stacked form. Desktop/wide-theme follow-up is pending.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [ ] Introduce recurring tasks with daily, weekly and custom recurrence schedules. Reference: Todoist.
