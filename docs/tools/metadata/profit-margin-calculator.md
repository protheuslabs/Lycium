---
tool: profit-margin-calculator
name: "Profit Margin and Markup Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/profit-margin-calculator
priority: standard
review_status: reviewed
last_substantive_review: 2027-01-01
---

# Profit Margin and Markup Calculator

## Purpose and users

Calculate profit, margin, and markup from revenue and cost. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net Margin Calculator](https://www.calculator.net/margin-calculator.html) — Competitive benchmark, URL and form reviewed 2026-12-09. Its labeled inputs ask for a minimum of two known values before solving for the others. Lycium can retain explicit modes and prompt for each mode's missing values.
- [Shopify Profit Margin Calculator](https://www.shopify.com/tools/profit-margin-calculator) — Workflow reference, reviewed 2026-12-09. Pairs item cost and markup controls with currency/percent labels and defines margin against selling price. Lycium can distinguish an unentered percent or amount from a deliberate zero and keep the formula denominators explicit.

## Verified baseline

- In both modes, a cleared field previously reached the calculator as numeric zero. For example, clearing cost showed 100% margin at a positive selling price. Each mode now waits for its own inputs while still allowing an explicit zero.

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

- 2026-12-09 — Prevented incomplete inputs from producing valid-looking outputs, based on a reproduced blank-as-zero defect and the required-input patterns above. Verified with standalone/Quick Tools browser coverage and finance model checks. No maturity level assigned.

## Next review

Check whether displaying cost and revenue as the respective markup and margin denominators improves comprehension, especially when one denominator is zero.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add reverse calculation mode for required selling price from cost and desired margin. Reuses finance input/output conventions; validates target margin below 100%. Browser review verified the $100 cost / 20% margin result and rejection at 100%; model and TypeScript checks pass.

## 2026-12-21 scoped reliability pass

Extremely unbalanced finite revenue and cost previously displayed an infinite margin or markup as a percent. Results outside numeric range now show a clear validation message while a zero denominator keeps its existing undefined meaning.

Existing margin/markup references and formula retained. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.

## 2027-01-01 scoped finance workflow pass

- **Correctness:** required selling price now rounds UP to a payable cent; e.g. cost $100 / target margin 30% yields $142.86, whereas nearest-cent $142.86 happens to work but other costs can undershoot. The next lower cent fails the 30% target; tests include exact-cent and fractional-cent values. Currency rounding uses exact decimal ratios in the existing browser-local model.
- **Functionality:** target markup workflow separately solves selling price and profit from positive cost and nonnegative markup (even above 100%). Calculator.net Margin Calculator and Shopify markup references are the existing workflow evidence; distinct mode prevents confusing markup with margin, preserves each target and indicates missing inputs. No copied code or new dependency.
- Evidence: finance model tests and `e2e/jan1-finance.spec.ts` cover margin/markup targets, rounded minimum charge, and switching modes. Browser/production verification tracked separately; no maturity promotion.
