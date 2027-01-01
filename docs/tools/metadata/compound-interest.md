---
tool: compound-interest
name: "Compound Interest Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/compound-interest
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: 2027-01-01
---

# Compound Interest Calculator

## Purpose and users

Project a balance with regular beginning- or end-of-period contributions and compound interest. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Investor.gov calculator](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) (competitive; first-party page reviewed 2026-12-27, not executed). Includes monthly contributions or withdrawals, compound frequency and rate variation; compare clear assumptions and optional low/high scenarios.

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Calculator.net Investment Calculator](https://www.calculator.net/investment-calculator.html) — Workflow benchmark for regular contributions and balance projections. Keep contribution timing and zero-rate results explicit.
- [NumPy Financial FV](https://numpy.org/numpy-financial/latest/_api_stubs/numpy_financial.fv.html) — Technical reference for rate per period and end-of-period payment timing.

## Open-Source Implementations

Reviewed 2026-12-13.

- **Reference only; local implementation retained.** [NumPy Financial](https://github.com/numpy/numpy-financial) v1.0.0: reviewed [FV in _financial.py](https://github.com/numpy/numpy-financial/blob/v1.0.0/numpy_financial/_financial.py) and [fixture tests](https://github.com/numpy/numpy-financial/blob/v1.0.0/numpy_financial/tests/test_financial.py). [Repository license](https://github.com/numpy/numpy-financial/blob/v1.0.0/LICENSE.txt) is BSD-3-Clause; its Python/NumPy runtime has its own [BSD license and notices](https://github.com/numpy/numpy/blob/v1.26.4/LICENSE.txt). Review current dependency pins/licensing before any adoption; copying requires preserving the applicable notices and disclaimers. The formulas and timing cases are useful independent comparators. The Python package is not suitable for direct use in this small static browser calculator, and the reviewed formula does not remove near-zero cancellation. Keep the browser-native calculation; no source copied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- This pass reviewed the correctness and reliability gaps below; independent quality scoring and comprehensive competitive parity remain unassessed.

## Candidate first-pass improvement

Check whether rate period, timing convention, and calculation assumptions are explicit; add a result breakdown only where it improves verification. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formula cases, timing conventions, amortization/rounding, and explanatory output.
- **Correctness constraints:** State rate period, cash-flow timing, compounding and rounding assumptions; do not present estimates as personalized financial advice.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a stacked growth chart distinguishing initial principal, contributions and accumulated interest. Rendered projection separates total balance from deposited principal and contributions on a bounded, responsive chart; values derive from the current model inputs. Browser checks passed desktop/mobile. The chart is a two-line comparison rather than a filled stacked area.

## 2026-12-13 improvement pass

The blank rate previously presented a valid 0% projection; the positive rate 1e-14% could drop all recurring contributions. The revised flow waits for required fields, accepts explicit zero, and projects $2,200.00 for $1,000 + 12 contributions of $100 at either rate to displayed precision. Keeps calculation and inputs local. Next: compare export and chart accessibility.

- Quality dimensions: correctness and reliability; no score change.

## 2026-12-21 scoped reliability pass

A completely unfunded projection could produce an overflow error at long duration and high rate because zero was multiplied by an overflowing intermediate. With no initial balance or contributions the result is now zero throughout the projection.

Existing investment and future-value references retained, including the distinct initial balance and contribution terms. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.

## 2027-01-01 scoped finance workflow pass

- **Functionality/correctness:** ordinary and beginning-of-period deposits now produce distinct projections, including zero rate and duration. The NumPy Financial FV documentation and pinned existing BSD reference in this dossier distinguish payment timing; browser-native formula retained, no new dependency or copied source.
- **Usability:** final interest earned is displayed separately from amounts contributed (Calculator.net Investment Calculator / Investor.gov projection pattern) so users need not subtract totals manually. Both summaries and charts use the selected timing.
- Evidence: deterministic model regressions and `e2e/jan1-finance.spec.ts` cover $1,000 principal, $100 annual contribution, 12% and one year: end $1,220/$120 growth; beginning $1,232/$132 growth; zero-rate growth $0. Unit execution recorded separately from browser release verification. No maturity promotion. Local calculation only; contribution frequency still matches compounding frequency.
