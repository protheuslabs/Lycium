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

- [MyStudyLife](https://mystudylife.com/faq/) (competitive, 2026-12-27): describes grades alongside course timetable, exams and homework; make course identity and term totals easy to distinguish.
- [Power Planner](https://web.api.powerplanner.net/) (competitive, 2026-12-27): combines student planning and grade calculator workflows; preserve term history while updating course grades.
- [Canvas What-If Grades](https://community.instructure.com/en/instructure/kb/articles/661309-how-do-i-approximate-my-assignment-scores-using-the-what-if-grades-feature) (workflow, 2026-12-27): documents hypothetical scores before or after submission; keep estimates separate from recorded grades.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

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

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add semester-based grade history and a cumulative GPA view.

## Improvement history

- **2026-12-08 — Semester history and cumulative GPA.** Added an explicit named-term archive action that snapshots current courses and clears the active term, a read-only history with course/credit/grade details, and cumulative GPA weighted across current and archived course credits. Existing grade-tracker v1 local data remains readable and is migrated with an empty history. The shared GPA weighting model is reused. Deterministic model tests and TypeScript passed; live desktop and 390px mobile review verified archive, a 3.75 historical term across four credits, subsequent 4.00 current-term performance, 3.88 cumulative GPA, and persistence after reload (after waiting for the gradebook’s `aria-busy` load state). Playwright could not start its configured server because `listen EPERM` blocked `127.0.0.1:5001`; an E2E assertion was added but not run. The live theme review was dark only; stored history is currently read-only and a mistaken entry can be removed with confirmation.

## 2026-12-24 correctness pass

Existing UW reference plus [UC Berkeley Registrar grade definitions](https://registrar.berkeley.edu/academic-records/grades-grading/) (documentation checked 2026-12-24) reinforce that weighted grades are estimates under institution-specific rules. Blank-looking course and semester names previously threw inside deferred React state updates, beyond the submit handler catch. Validate against current state before committing and keep draft/course records recoverable, with stable generated IDs. No grade-scale or storage-schema change. Next: independent archival editing review.

Verification: three new scoped production-mode component workflows failed on exact main a3c1c7c and passed on the candidate in Chromium desktop and Pixel 7 (6/6); 10 targeted model tests and scoped strict TypeScript passed. Full application build and standalone/Quick Tools hosted checks pending; no maturity promotion.

## 2026-12-31 gradebook correction pass

Existing MyStudyLife and Power Planner reference documentation encourages preserving course and term identity during corrections. Source implementation required deletion/recreation to correct course names or credits, and had no safe way to correct an archived semester. Allow editing these details without replacing course IDs; invalid patches cannot drop a record. Reopen an archived semester only with an empty active term, moving rather than duplicating its courses, with its name prefilled for resaving. Acceptance: corrected credits and identity, unchanged cumulative GPA across reopening, refusal to overwrite a populated term and persistence after reload. Candidate tests: `gradeTrackerModel.test.ts`, `e2e/dec31-focus.spec.ts`. Built on existing grade weighting and archive storage rather than copying external code. No maturity changes; hosted verification pending. Next gap: explicit per-institution grade scale policies and archival corrections without reopening an active term.
