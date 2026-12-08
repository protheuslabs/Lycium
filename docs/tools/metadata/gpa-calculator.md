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
