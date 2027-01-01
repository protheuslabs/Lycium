---
tool: break-even-calculator
name: "Break-even Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/break-even-calculator
priority: standard
review_status: reviewed
last_substantive_review: 2027-01-01
---

# Break-even Calculator

## Purpose and users

Calculate the sales volume needed to cover fixed and per-unit costs. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Shopify Break-even Calculator](https://www.shopify.com/tools/break-even-calculator) — Competitive benchmark, reviewed 2026-12-09. Accepts fixed cost, order value and variable cost; groups whole orders, revenue needed, and profit per order as key metrics, separate from the cost/revenue chart. Lycium can keep the chart's continuous intersection while aligning the actionable revenue with whole-unit sales.
- [Clyro Break-even Calculator](https://www.clyro.com/free-tools/break-even-calculator) — Workflow reference, reviewed 2026-12-09. Calculates whole units, revenue and contribution; a worked example connects per-unit contribution to units rounded up and revenue at that count. Lycium can show the same arithmetic relationship without adopting seller-specific fee assumptions.

## Verified baseline

- With fixed costs of $1,000, unit cost of $4, and price of $10, the previous result showed 167 units but $1,666.67 revenue (the fractional intersection). Clearing fixed costs also silently calculated a zero-cost scenario. The calculator now reports $1,670 revenue at 167 sales and $6 contribution per unit. It also calculates whole-unit thresholds in integer cents when amounts are cent-exact, avoiding a spurious extra sale. It waits for all inputs before showing results or the chart.

## Candidate first-pass improvement

Check whether rate period, timing convention, and calculation assumptions are explicit; add a result breakdown only where it improves verification. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formula cases, timing conventions, amortization/rounding, and explanatory output.
- **Correctness constraints:** State rate period, cash-flow timing, compounding and rounding assumptions; do not present estimates as personalized financial advice.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/finance-utility-results.spec.ts`
- `apps/lycium-web/src/components/Utilities/FinanceUtilityModel.test.ts`
- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- 2026-12-09 — Matched the sales target and revenue basis using the Shopify and Clyro workflows, and stopped treating missing values as zero. The continuous intersection stays marked on the chart. Verified with finance model and standalone/Quick Tools browser checks. No maturity level assigned.

## Next review

Check chart marker placement when break-even is at the origin or near an edge; review familiar examples involving fractional-cent unit costs.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Plot revenue and total costs, marking the point at which they intersect. The chart plots current-model revenue and fixed plus variable costs, with the calculated continuous break-even quantity marked; browser checks passed desktop/mobile.

## 2027-01-01 scoped finance workflow pass

- **Reliability/correctness:** exact decimal whole-sale ceiling now applies to fractional-cent unit costs as well as ordinary cents (prior binary ratio gave 1.0000000000000009 for fixed $0.001 and contribution $0.001, suggesting two sales instead of one). Shows fractional-cent contribution/revenue rather than rounding meaningful numbers to $0.00. Retains Shopify/Clyro whole-sale action and continuous chart assumptions; local decimal arithmetic uses BigInt, no external implementation adopted.
- Evidence: deterministic model tests include 0.001/0.008/0.009, slightly above that threshold, and scientific notation; `e2e/jan1-finance.spec.ts` covers live inputs and output. Production/browser status remains separate, no maturity promotion. Next: evaluate edge marker placement without changing shared plot interfaces.
