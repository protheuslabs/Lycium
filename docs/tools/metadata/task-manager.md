---
tool: task-manager
name: "Task Manager"
classification: utility
subject: "Study & Teaching"
route: /utilities/task-manager
priority: flagship-candidate
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-29
---

# Task Manager

## External references

- [Todoist’s Eisenhower Matrix guide](https://www.todoist.com/productivity-methods/eisenhower-matrix) — Reference the distinction between urgency and importance and the four-quadrant workflow; do not copy branding or require a Todoist account.

- [Microsoft To Do](https://support.microsoft.com/en-us/todo/add-due-dates-and-reminders-in-microsoft-to-do) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Per-task dates and reminders are separate fields; benchmark a simple editable due date and clear overdue state without cloud reminders.
- [Trello](https://support.atlassian.com/trello/docs/adding-dates-to-cards/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Card start and due dates expose scheduling in the board; test consistent due-date labels when moving tasks between Lycium views.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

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

- [x] Introduce recurring tasks with daily, weekly and custom recurrence schedules. Reference: Todoist.

## 2026-12-26 workflow refinement

[Todoist recurring completion](https://www.todoist.com/help/todoist/features/complete-a-task-with-a-recurring-date-dmI6SVqdP) and [Microsoft To Do task editing](https://support.microsoft.com/en-us/todo/create-edit-delete-and-restore-tasks) (competitive workflow): a recurring task advances to its next scheduled date and checklist work should remain editable. Lycium now actually wires recurrence to both completion controls, generates an open next occurrence with reset checklist, retains the completed task, avoids duplicate next occurrences from re-completion, and requires a due date for new recurring tasks. Checklist members can be removed without deleting their parent. This is narrower than Todoist scheduling: no skip-to-today or recurrence end controls.

Implementation decision: Existing studyTaskModel and utility state retained. No third-party implementation copied; source fixes to existing broken workflows.

Verification: scoped model/browser regressions added in dec26-productivity; hosted and production verification pending. Maturity unchanged.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.

## 2026-12-29 focused workflow refinement

Explicit valid recurring due date and whole-number interval from 1–180 days are required; blank custom interval no longer becomes daily silently and malformed saved dates cannot roll into another month. Reused local recurrence model, existing Vikunja reference-only assessment and Microsoft To Do recurring workflow. Model tests and browser scenario cover rejected blank and valid 3-day task. Next: per-series edit semantics. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.
