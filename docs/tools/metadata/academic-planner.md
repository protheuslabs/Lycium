---
tool: academic-planner
name: Academic Planner
classification: utility
subject: "Study & Teaching"
route: /utilities/academic-planner
priority: medium
review_status: reviewed
last_substantive_review: 2026-12-29
---

# Academic Planner

## External references

- [MyStudyLife](https://mystudylife.com/tour/) (competitive; first-party page reviewed 2026-12-27, not executed). Class schedules, exams and assignments share a student-oriented planner; compare recurring class schedules plus upcoming deadlines.
- [myHomework](https://myhomeworkapp.com/help/effective-use) (workflow; first-party page reviewed 2026-12-27, not executed). Manage classes and track assignment due dates; benchmark quick entry and chronological upcoming-work views.

- [MDN: `<input type="date">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/date) — Native date input semantics and value format.

Plan semester dates, classes, assignment deadlines, and study sessions in a browser-local calendar.

## Scope

- Monthly calendar with date selection and event counts.
- All-day or timed class, deadline, and study events.
- Semester start and end dates.
- Browser-local persistence and cross-tab refresh.
- Direct utility route and Quick Tools discovery.

Task checklists remain in Task Manager, and detailed daily focus blocks remain in Timeboxing Planner to avoid duplicating their workflows.

## Verification

- Four deterministic calendar model tests cover sorting, date selection, range selection, invalid input, deletion, semester ranges, and time formatting.
- Playwright passed desktop/mobile for direct route, event and semester persistence, Quick Tools discovery, responsive layout, and light/dark rendering. Screenshots reviewed.

## Improvement history

Implemented and reviewed on 2026-12-07. The selected calendar date and month persist across reloads and internal navigation. Task Manager retains checklists and Timeboxing Planner retains detailed daily blocks.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Support recurring class events throughout the selected semester rather than requiring individual event creation.

## 2026-12-26 workflow refinement

[Google Calendar week views](https://support.google.com/calendar/answer/6110849) and [timed events](https://support.google.com/calendar/answer/72143) (competitive workflow): week scope and local displayed event time must match the selected dates. Academic Planner now totals the Monday–Sunday week containing the selected day, rather than the entire semester, and formats minutes without fractional hour text. Degree completed credits are bounded on edit to prevent invalid persisted quantities.

Implementation decision: Retains local calendar and credit model. No external code or dependencies added.

Verification: scoped model/browser regressions added in dec26-productivity; hosted and production verification pending. Maturity unchanged.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.

## 2026-12-29 focused workflow refinement

Calendar recurrence uses UTC calendar-date arithmetic to prevent DST and timezone date drift; respects a supplied semester end (up to 104 occurrences, or 16 without an end date), rejects out-of-semester series rather than silently inserting a single event. Event model rejects incomplete and nonfinite time pairs. Existing MyStudyLife/myHomework and pinned Vikunja reference reviewed 2026-12-26 remain relevant; no new code or dependencies. Model tests cover long semester and incomplete times; browser scenario covers out-of-range input. Next: editing a whole recurring series. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.

## 2027-01-01 calendar rollover integration repair

- A static December build served in January could hydrate against a different browser-local calendar month, producing React hydration errors. The initial render now shows a short loading state and resolves the current browser date or valid saved selection after mount, preserving semester data. Browser regressions use a relative semester fixture, exercise next/previous navigation and persistence, and verify leap-day hydration without a mismatch. No maturity promotion.
