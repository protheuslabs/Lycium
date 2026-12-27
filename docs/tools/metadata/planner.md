---
tool: planner
name: "Planner"
classification: studio
subject: "Study"
route: /tools/planner
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
---

# Planner

## Purpose and scope

Calendar, task inbox, and timeboxing for classes, work, and life. Source inspection: `PlannerApp.tsx and plannerModel.ts`. Calendar views, tasks, recurring events and ICS export are present in source; representative timezone, recurrence and recovery workflows have not been independently retested.

## External references

- [Todoist](https://www.todoist.com/help/todoist/get-started/time-blocking-in-todoist-d6Pf1uTpc) — Competitive/workflow; calendar layout couples dated tasks with duration, scheduling and rescheduling; compare inbox-to-calendar assignment and conflict feedback.
- [TickTick](https://help.ticktick.com/articles/7054286604315131904) — Competitive; smart lists, task reminders, recurrence and day/week/month calendar; compare common recurring-task and task-list workflows.
- [Sunsama](https://help.sunsama.com/docs/getting-started/basics/timeboxing-the-basics/) — Workflow; drag estimated tasks into calendar blocks, optionally external calendars; benchmark duration-aware timeboxing and preserve local-only defaults.
- [Google Calendar](https://support.google.com/calendar/answer/9901136) — Competitive/workflow; create date/time/duration tasks and see pending tasks in calendar; compare all-day vs timed semantics and overdue recovery.
- [Microsoft Planner](https://support.microsoft.com/en-us/planner/training/manage-your-tasks-with-my-tasks-and-my-day) — Workflow; My Day and My Tasks separate daily priorities from long-lived work; benchmark a daily agenda without losing unfinished tasks.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.
