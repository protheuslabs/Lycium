---
tool: net-present-value
name: "Net Present Value Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/net-present-value
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: 2027-01-01
---

# Net Present Value Calculator

## Purpose and users

Discount an ordered series of cash flows to calculate NPV. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni NPV](https://www.omnicalculator.com/finance/net-present-value) — **competitive; reviewed 2026-12-27.** Individual annual cash flows and discount rate; make period-zero investment and later flows explicit.
- [Excel NPV](https://support.microsoft.com/en-us/excel/functions/npv-function) — **workflow; reviewed 2026-12-27.** Discounted positive and negative cash-flow sequence; show end-of-period timing and compare an export against spreadsheet math.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added an editable cash-flow timeline below the NPV fields: each period becomes a row with an editable amount input and an accent-styled inflow/outflow distinction via data attributes. Verified in Chromium with four editable rows across Now, Period 1, Period 2, and Period 3, three of which are colored as inflows.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Introduce an editable cash-flow timeline that visually distinguishes inflows and outflows by period.

## 2026-12-21 scoped reliability pass

A semicolon/space-pasted sequence previously produced an inconsistent timeline; empty explicit periods silently shifted future cash flows. The editable timeline and calculation now use the same decimal parser, require explicit zero periods, and never treat an empty discount rate as zero.

[Microsoft NPV](https://support.microsoft.com/en-gb/access/functions/npv-function) distinguishes the time-zero amount and equal-period values. [CalculatorSoup NPV](https://www.calculatorsoup.com/calculators/financial/net-present-value-calculator.php) is a workflow benchmark for an explicit starting investment and period-by-period amounts. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.

## 2027-01-01 scoped finance workflow pass

- **Reliability:** clearing an individual timeline field preserves its period and blank draft, suppresses NPV until intentionally filled; an explicit zero remains valid. Source defect: Number('') silently substituted zero before.
- **Functionality/verification:** per-period present value displayed adjacent to entered nominal cash flow, including unchanged period zero; matches the Excel/Omni period-by-period discount workflow documented above. Existing discount model retained and factored into a reusable function; no dependencies or source copied.
- Evidence: deterministic present-value checks and `e2e/jan1-finance.spec.ts` cover -1000, 550, 605 at 10%, blank period 1, explicit zero and unchanged period 2. Browser/production checks tracked separately; no maturity promotion. Next: evaluate bulk timeline editing and bounded tabular export.
