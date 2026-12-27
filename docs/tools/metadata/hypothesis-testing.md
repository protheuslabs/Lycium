---
tool: hypothesis-testing
name: "Hypothesis Testing Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/hypothesis-testing
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Hypothesis Testing Calculator

## Purpose and users

Supports students and instructors running intro/intermediate statistical tests (`one-sample-t`, `one-sample-z`, Welch `two-sample-t`, `proportion-z`, and `chi-square-gof`) with shaded rejection regions, *p*-values, and confidence intervals.

## External references

- [NIST/SEMATECH e-Handbook of Statistical Methods](https://www.itl.nist.gov/div898/handbook/prc/section2/prc2.htm) — Reference equations for hypothesis testing, Student-t, normal, and chi-square procedures.

- [GraphPad QuickCalcs](https://www.graphpad.com/quickcalcs/) (competitive, 2026-12-27): offers t tests, confidence intervals and P-value conversion across distributions; expose tail choice, statistic and degrees of freedom separately from decision.
- [Pearson Hypothesis Testing Calculator](https://www.pearson.com/channels/calculators/hypothesis-testing-calculator) (competitive/workflow, 2026-12-27): documents summary-statistic or raw data inputs, assumptions and plain-language conclusion; show assumptions and reject invalid expected counts with actionable explanation.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Verified baseline

- Implemented UI-independent statistical approximations (`normalCdf`, `inverseNormalCdf`, `studentTCdf`, `inverseStudentT`, `chiSquareUpperP`, `runHypothesisTest`) in `apps/lycium-web/src/components/Utilities/hypothesisTestModel.ts`.
- Added visual distribution curve with shaded rejection regions in `apps/lycium-web/src/components/Utilities/HypothesisTestingUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/hypothesisTestModel.test.ts`

## Next review

Verify responsive desktop/mobile rendering and light/dark contrast in a live Chromium session.


## 2026-12-17 portfolio consolidation

Added one-way ANOVA statistics, critical values, confidence intervals and assumptions guidance.


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [SciPy chisquare documentation](https://docs.scipy.org/doc/scipy-1.15.1/reference/generated/scipy.stats.chisquare.html). Reviewed published documentation/product instructions, not a hands-on comparison. Pearson goodness-of-fit requires matching observed and expected totals, and expected frequencies should be sufficiently large.
- Implementation: Missing means no longer become zero, count inputs require whole numbers and blank categories no longer collapse; goodness-of-fit rejects unequal or nonpositive totals.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Zero mean remains valid, fractional sample count fails, equal totals retain statistic, unequal totals fail.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.
