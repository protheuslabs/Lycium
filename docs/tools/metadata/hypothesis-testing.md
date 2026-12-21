---
tool: hypothesis-testing
name: "Hypothesis Testing Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/hypothesis-testing
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Hypothesis Testing Calculator

## Purpose and users

Supports students and instructors running intro/intermediate statistical tests (`one-sample-t`, `one-sample-z`, Welch `two-sample-t`, `proportion-z`, and `chi-square-gof`) with shaded rejection regions, *p*-values, and confidence intervals.

## External references

- [NIST/SEMATECH e-Handbook of Statistical Methods](https://www.itl.nist.gov/div898/handbook/prc/section2/prc2.htm) — Reference equations for hypothesis testing, Student-t, normal, and chi-square procedures.

## Verified baseline

- Implemented UI-independent statistical approximations (`normalCdf`, `inverseNormalCdf`, `studentTCdf`, `inverseStudentT`, `chiSquareUpperP`, `runHypothesisTest`) in `apps/lycium-web/src/components/Utilities/hypothesisTestModel.ts`.
- Added visual distribution curve with shaded rejection regions in `apps/lycium-web/src/components/Utilities/HypothesisTestingUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/hypothesisTestModel.test.ts`

## Next review

Verify responsive desktop/mobile rendering and light/dark contrast in a live Chromium session.


## 2026-12-17 portfolio consolidation

Added one-way ANOVA statistics, critical values, confidence intervals and assumptions guidance.
