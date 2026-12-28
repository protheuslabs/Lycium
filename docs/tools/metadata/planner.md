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

- [Apple Calendar repeating events](https://support.apple.com/guide/calendar/set-up-or-delete-a-repeating-event-icl1018/mac) — competitive/workflow, individual calendar users; occurrence, future and entire-series deletion options, configurable end and repeat patterns. Benchmark explicit series-level versus occurrence-level edit/delete choices; don't inherit account syncing.
- [Reclaim time blocking](https://reclaim.ai/glossary/time-blocking) — adjacent workflow, busy knowledge workers; use flexible duration/deadline blocks to make planned work realistic and show conflicts. Benchmark manual schedule flexibility before any automation; automatic scheduling is not implemented or claimed.
- [FullCalendar recurring events](https://fullcalendar.io/docs/recurring-events) — technical/workflow; recurrence grouped by event definition and drag patterns; compare calendar interactions without replacing local domain semantics prematurely.
- [IETF iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545) — technical standard, portable calendar interchange; compare VEVENT date-only, time, end, recurrence and escaped text semantics. This is a format expectation, not a competitive application.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

- **Reference-only, possible direct integration candidate:** [FullCalendar v6.1.15 at 4bc50ac7e907a4ba4737e8d5dc13f6144152466d](https://github.com/fullcalendar/fullcalendar/tree/4bc50ac7e907a4ba4737e8d5dc13f6144152466d), [MIT LICENSE.md](https://github.com/fullcalendar/fullcalendar/blob/4bc50ac7e907a4ba4737e8d5dc13f6144152466d/LICENSE.md). Inspected [simple recurrence implementation](https://github.com/fullcalendar/fullcalendar/blob/4bc50ac7e907a4ba4737e8d5dc13f6144152466d/packages/core/src/structs/recurring-event-simple.ts) and [recurrence tests](https://github.com/fullcalendar/fullcalendar/blob/4bc50ac7e907a4ba4737e8d5dc13f6144152466d/tests/src/event-data/recurring.ts); test tree also includes `tests/src/event-drag/touch.ts` and `tests/src/event-drag/repeating.ts`. Core manifest depends on Preact ~10.12.1; interaction manifest requires core ~6.1.15. Browser TypeScript architecture is plausible, but React/Preact bundle overhead, keyboard/touch behavior, current maintenance/security, complete transitive licenses and third-party assets are not cleared. Standard package MIT requires retaining copyright/license; premium plugins are excluded from this assessment. No source copied, package installed or fork. Keep the pure local `plannerModel.ts` recurrence/layout and source-managed event identity until testing identifies a real benefit; if the interaction layer is adopted, use standard core/interaction adapters only after compatibility and licensing verification and register shared calendar infrastructure. Monitor upstream release/security notes before upgrade or adoption.

## Comparative workflow review (2026-12-28)

First-party documentation and revision-pinned source reviewed; the new references were not tested interactively. Existing source reviewed at `26d690e`: `PlannerApp.tsx`, `plannerModel.ts`, `plannerModel.test.ts`, and named browser coverage `planner-editing.spec.ts` / `planner-followup.spec.ts`. No test result or maturity promotion asserted here.

| Workflow | Reference expectation | Current Lycium source / gap |
|---|---|---|
| Capture a task, estimate time, schedule | Todoist / Sunsama / Reclaim: keep inbox and schedule connected | Task and event records, duration and linked taskId; exercise completion/rescheduling and prevent duplicate time blocks. |
| Navigate overlapping commitments | Google Calendar / TickTick: day/week/month with timed and all-day event distinctions | Source has views, work/study calendar filters, overlap layout; representative timezone/mobile and dense-day workflow unverified. |
| Edit recurrence without accidental loss | Apple Calendar: explicit scope and ending | Local model supports daily/weekly/monthly recurrence; no series exception or end-date fields in PlannerEvent. |
| Recover and export a reliable schedule | RFC 5545: importable event identity/date/time/recurrence | Local storage and ICS export present; exporter constructs DTSTART/DTEND on same day, omits DTSTAMP and does not escape summary. Import/readback and recoverability unverified. |

Ranked implementation backlog (not completed):

1. **P1 — ICS interoperability:** extend or reuse the existing Syllabus Extractor calendar export path after checking its shared semantics. Serialize unique UID/DTSTAMP, escaped text, date-only all-day events, next-day end for midnight crossing, and recurrence. Assert round trip using independent calendar parser fixtures: newline, semicolon, DST-adjacent event, leap day and 23:30+90 minutes; don't add inaccurate sync claims.
2. **P1 — recurrence safety:** define occurrence/series scope, recurrence ending and skipped occurrence behavior before touching the persisted schema. Schedule weekly class, skip one occurrence, edit only a later occurrence, reload, and export the same schedule; test monthly 31st semantics and source-managed identity without duplicated class deadlines.
3. **P2 — keyboard and mobile timeboxing:** make a task's duration and scheduled status visible; offer accessible non-drag scheduling and explicit overlap warning rather than silently losing a task. Test capture→schedule→reschedule→complete→reload using only keyboard and at 390px viewport; preserve independent task and event identity.
4. **P2 — compact daily view/recovery:** useful unfinished work and named calendar filters should persist after reload; add storage failure/recovery feedback and test corrupted/empty persisted state. Keep cloud calendar sync and automatic scheduling out of scope.
