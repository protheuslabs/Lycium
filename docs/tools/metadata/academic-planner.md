---
tool: academic-planner
name: Academic Planner
classification: utility
subject: "Study & Teaching"
route: /utilities/academic-planner
priority: medium
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Academic Planner

## External references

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
