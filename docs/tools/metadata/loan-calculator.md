---
tool: loan-calculator
name: "Loan Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/loan-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: 2026-12-13
---

# Loan Calculator

## Purpose and users

Estimate fixed-rate monthly payments, total interest, and amortization. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Calculator.net Loan Calculator](https://www.calculator.net/loan-calculator.html) — Competitive benchmark for separating payment, total cost and amortization.
- [LibreOffice Calc PMT](https://help.libreoffice.org/latest/en-GB/text/scalc/01/04060119.html) — Workflow/technical reference for matching payment period, rate and term.

- [Bankrate Loan Calculator](https://www.bankrate.com/loans/loan-calculator/) — competitive; Provides amortization and payment calculation benchmark; compare monthly payment and total interest independently from input edits; account for rate and term assumptions.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Open-Source Implementations

Reviewed 2026-12-13.

- **Reference only; local implementation retained.** [NumPy Financial](https://github.com/numpy/numpy-financial) v1.0.0: reviewed [PMT in _financial.py](https://github.com/numpy/numpy-financial/blob/v1.0.0/numpy_financial/_financial.py) and [fixture tests](https://github.com/numpy/numpy-financial/blob/v1.0.0/numpy_financial/tests/test_financial.py). [Repository license](https://github.com/numpy/numpy-financial/blob/v1.0.0/LICENSE.txt) is BSD-3-Clause; its Python/NumPy runtime has its own [BSD license and notices](https://github.com/numpy/numpy/blob/v1.26.4/LICENSE.txt). Review current dependency pins/licensing before any adoption; copying requires preserving the applicable notices and disclaimers. The formulas and timing cases are useful independent comparators. The Python package is not suitable for direct use in this small static browser calculator, and the reviewed formula does not remove near-zero cancellation. Keep the browser-native calculation; no source copied.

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

2026-12-08 — Added a CSV download button to the existing amortization schedule table. Verified in Chromium on the route; the schedule table and download button render and are clickable.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a downloadable amortization schedule showing monthly principal, interest and remaining balance.

## 2026-12-13 improvement pass

A blank rate looked like a zero-interest loan; a tiny positive rate could display infinity. The flow now waits for required terms and returns $100.00/month for $1,200 over 12 months at both zero and 1e-14% to displayed precision, with a finite schedule. Inputs remain local; taxes, insurance and fees are out of scope. Next: round-trip exported schedules against displayed cents.

- Quality dimensions: correctness and reliability; no score change.


## 2027-01-02 scoped workflow refinement

Existing Bankrate/Calculator.net amortization references and prior pinned NumPy Financial v1.0.0 reference-only decision suffice. Fixed-payment schedules previously could not model a recurring extra principal payment, leaving early-payoff planning to an external calculator. Added optional nonnegative extra principal per month, capped the last installment, stopped rows at actual payoff, and surfaced months saved; the exported schedule follows the same calculation. The base principal and rate workflow remains unchanged. Deterministic zero-rate and interest-bearing model tests verify early payoff, principal conservation, lower interest and last balance; dedicated browser case verifies CSV. No upstream source copied or dependency added. Next: separately validate displayed-cent rounding conventions against a lender schedule.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
