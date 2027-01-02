---
tool: inflation-calculator
name: "Inflation Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/inflation-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Inflation Calculator

## Purpose and users

Estimate the future cost of an amount using an inflation rate you provide. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Calculator.net Inflation Calculator](https://www.calculator.net/inflation-calculator.html) — competitive; Separates historical CPI purchasing-power conversion from assumed flat-rate forecasts; clearly separate fixed-rate scenarios from real historical series.
- [BLS CPI Inflation Calculator](https://www.bls.gov/data/inflation_calculator.htm) — competitive / authoritative data workflow; Explains CPI-U series coverage; show data source, region and period only where actual historical data is provided.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether rate period, timing convention, and calculation assumptions are explicit; add a result breakdown only where it improves verification. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formula cases, timing conventions, amortization/rounding, and explanatory output.
- **Correctness constraints:** State rate period, cash-flow timing, compounding and rounding assumptions; do not present estimates as personalized financial advice.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add future replacement cost, real value of a fixed nominal amount, and a two-series price/purchasing-power chart. Reuses existing inflation assumptions; browser review verified the $100, 3%, 10-year result and chart on desktop/mobile. Model and TypeScript checks pass.


## 2026-12-22 correctness pass (pending release)

- [Calculator.net inflation calculator](https://www.calculator.net/inflation-calculator.html) (workflow reference, 2026-12-22): separates historical CPI from theoretical forward/backward flat-rate calculations with explicit amount, rate and years. [Omni Inflation](https://www.omnicalculator.com/finance/inflation) (workflow reference, reviewed public page 2026-12-22) links purchasing power to equivalent salary across dates; this reinforces labeling the result as purchasing power, not a forecast. The historical data workflow is outside this small fixed-rate repair. Preserve hypothetical fixed-rate scope rather than implying historical CPI.
- Blank rate, years and amount previously became zero and returned plausible but misleading estimates and charts. Require each field to be explicitly entered, preserving explicit zero; suppressed chart and result when input incomplete. Existing model reused, no new code dependency. Standalone desktop/mobile and dark Quick Tools regressions passed; production deployment pending. No rating change.

Dec22 candidate verification: production-mode build/typecheck, 28 focused model tests (three suites), eight dedicated standalone desktop/mobile checks and two dark Quick Tools workflow checks passed. The new distribution test initially used a mismatched label locator; switched to the observed accessible combobox role without changing the output assertion. No production verification or rating promotion.


## 2027-01-02 scoped workflow refinement

Existing Calculator.net fixed-rate workflow and BLS CPI reference are sufficient; no historical CPI data is claimed. Fractional-year planning was rejected by a whole-year-only guard despite the existing exponential model. Allow finite durations in 0–500 years, explain partial-year scenarios, and test 21% for half a year ($100 to $110; $90.91 real purchasing power). Native model and existing chart reused; no dependency or source adoption. Next: consider time unit selection and actual historical data only when evidence and source fit justify it.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
