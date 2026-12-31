---
tool: home-maintenance
name: "Home Maintenance Tracker"
classification: utility
subject: "General"
route: /utilities/home-maintenance
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Home Maintenance Tracker

## Purpose and users

Track recurring home or dorm maintenance tasks with a last-completed date and interval-based next due date.

## 2026-12-15 scoped refinement

Added CSV export of task intervals, completion dates, next due dates, and due status. Date-only calculations now use calendar-day arithmetic rather than local elapsed milliseconds. Guarded persistence until saved tasks load, and replaced one-off utility classes with a responsive Lycium-themed schedule and distinct overdue/due states.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 cleanup follow-up

Added inline schedule editing for task names, intervals and completion dates. The next due date recalculates after saving.

[Home Upkeep](https://github.com/tonyroberts/home-upkeep/tree/efdbe4266071e0ca7dc5c535f8868ccaed1a1569) uses completion-based recurrence (GPL-3.0). Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.

## External references

- [Todoist filters](https://www.todoist.com/help/todoist/features/introduction-to-filters-V98wIH) — Help documents relative-date and overdue task views.
- [Microsoft To Do](https://support.microsoft.com/en-us/todo/sort-and-search-in-lists) — Help documents sorting lists by due date.

First-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied.

## 2026-12-25 reference-backed workflow refinement

**Urgency-first maintenance schedule.** The schedule showed insertion order with no urgent-only view. Add Due now (overdue and today) and Upcoming views combined with existing search, sort earliest due first, and remove completed tasks from the urgent view when their next date advances. The full CSV still exports all tasks. Existing date arithmetic and list search reused.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.

## 2026-12-28 maintenance input and calendar correctness

The existing schedule always assumed a newly recorded task had been completed today, even when the last service was weeks ago; leaving the interval blank silently substituted 30 days. Following the existing Todoist overdue and Microsoft due-date references, accept an optional actual last-completed date and validate an explicit integer interval (1–1825 days). Tests in `e2e/dec28-life.spec.ts` cover rejection, historical due date, filtering and reload. Existing recurring local schedules remain unchanged. Next: assess reminders and multi-person coordination separately. No external code reuse or maturity promotion.

## 2026-12-31 Recover mistaken maintenance records and completions

Existing Todoist overdue/filter and Microsoft To Do sorting references plus pinned Home Upkeep (reference-only, GPL-3.0; no code reuse) suffice. Accidental Mark Done Today previously discarded the last completion date and shifted the urgent schedule permanently; reversible latest completion restores historical date and due calculation, with repeated same-day completion disabled and stale edited/deleted tasks invalidating undo. Accidental deletion now offers cumulative same-session recovery of complete schedule records, including interval, last date and identity. Reused internal localListUndo without dependency or external service. Next: reminders, first-service semantics and history remain limited.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
