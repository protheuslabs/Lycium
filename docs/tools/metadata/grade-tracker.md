tool: grade-tracker
name: "Grade Tracker"
classification: utility
subject: "Study & Teaching"
route: /utilities/grade-tracker
priority: high
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Grade Tracker

## External references

- [GPA scale overview (University of Washington)](https://registrar.washington.edu/students/gpa/) — illustrates that institutions publish grading-scale policies; consult the student's own institution for its official scale.

## Existing capability audit

- Lycium already provides one-shot GPA, weighted grade, and final-exam grade calculators.
- No semester gradebook persisted courses, credits, grades, and a live term GPA.

## Product scope

Store a browser-local course list, grade scale, and editable letter grades. Calculate term GPA by calling the existing `calculateGpa` function and report credit totals. This is a personal gradebook estimate; institutions may use different grade-point scales and rounding.

## Acceptance evidence

- Deterministic tests cover credit weighting, scale reuse, validation, normalization, updates, and deletion.
- Browser checks cover the direct route and Quick Tools, persistence, responsive layout, and light/dark rendering.

## Improvement history

Implemented 2026-12-07. See the Study Productivity Expansion checklist for test and rendered-review results.
