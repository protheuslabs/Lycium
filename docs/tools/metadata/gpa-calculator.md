---
tool: gpa-calculator
name: "GPA Calculator"
classification: utility
subject: "Study & Teaching"
route: /utilities/gpa-calculator
priority: high
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# GPA Calculator

## Purpose and users

Calculate credit-weighted GPA using a selectable common grading scale. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [CalculatorSoup GPA Calculator](https://www.calculatorsoup.com/calculators/statistics/gpa-calculator.php) (competitive, 2026-12-27): selects standard or weighted scale and calculates assigned grade points; expose scale selection and grade-point mapping.
- [Pearson GPA Calculator](https://www.pearson.com/channels/calculators/gpa-calculator) (competitive/workflow, 2026-12-27): distinguishes semester, cumulative, target and grade replacement modes with quality points; retain earlier GPA hours separately from total earned credits.
- [GPA Calculator college workflow](https://gpacalculator.net/college-gpa-calculator/) (competitive, 2026-12-27): uses grade and credits and optional prior GPA hours; show credit-weighted aggregation clearly before displaying a rounded result.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check first-use clarity, local persistence, and export/recovery; remove one friction point only if the current flow demonstrates it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/e2e/tools-landing.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add cumulative GPA calculation using previous credits and GPA alongside the current semester.

## Improvement history

- **2026-12-08 — Cumulative GPA projection.** Added optional prior cumulative GPA and graded-credit inputs and combined them with the current term by credit weight using the shared grade calculator model. Existing term calculation remains unchanged when prior-period inputs are collapsed or blank. Deterministic model tests and TypeScript passed; the live calculator produced 3.533 from 3.50 across 30 prior credits plus the default 3.63 GPA across 10 current credits. Playwright could not start its configured server because `listen EPERM` blocked `127.0.0.1:5001`; an E2E assertion was added but not run. Remaining limit: institution-specific exclusions (withdrawals, repeated-course replacement, pass/fail) are not modeled.

## 2026-12-18 cumulative projection reliability

- [University of Utah GPA Calculator](https://advising.utah.edu/academic-standards/gpa-calculator.php), workflow benchmark reviewed 2026-12-18. It returns both term and cumulative projections from the same per-course credit inputs plus prior GPA and units. Lycium likewise uses one validated credit total instead of reparsing credits differently. Institution-specific repeat policies remain out of scope.
- Before: spaces in the course credit list produced a valid term GPA but prevented cumulative projection. After: commas, semicolons, or whitespace produce 3.63 term and 3.533 combined for 10 current credits and a 3.50 prior GPA across 30 credits. Regression: AcademicUtilityModel and grade-calculator-minimums browser tests. No rating change.

### Open-Source Implementations

- [Saviru1 GPA Calculator at 8118430](https://github.com/Saviru1/gpa-calculator/tree/8118430a0af3d4fc42bf7e58a8043fe821199fbc), reference only. Reviewed [MIT license](https://github.com/Saviru1/gpa-calculator/blob/8118430a0af3d4fc42bf7e58a8043fe821199fbc/LICENSE) and [credit and cumulative calculation](https://github.com/Saviru1/gpa-calculator/blob/8118430a0af3d4fc42bf7e58a8043fe821199fbc/GPA%20Calculator.cpp). Source uses C++ standard-library headers and interactive console input; no app dependency fits the browser workflow, and no toolchain or binary is adopted. Source reuse would require retaining the MIT notice. Kept the existing typed browser model; no source copied or new dependency.

## 2027-01-01 graded-credit handling

- The existing Pearson and University of Utah cumulative GPA workflow references distinguish GPA credits from all earned/attempted credits. Previously non-letter course outcomes could not be represented; explicit P (pass) and W (withdrawal) now contribute no GPA credit or quality points, and included graded credits are shown. F remains graded. All-ungraded terms and unsafe numeric totals are rejected; institution-specific policies are still not inferred.
- Model regression passed; standalone browser regression in `e2e/jan1-academic-text.spec.ts` covers term and cumulative weighting. Existing local model retained; no new dependency. Next: assess institution-specific scale definitions and grade replacement separately. No maturity promotion.
