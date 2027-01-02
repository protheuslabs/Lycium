---
tool: subscription-budget
name: "Subscription and Work-Hours Audit"
classification: utility
subject: "Business & Finance"
route: /utilities/subscription-budget
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Subscription and Work-Hours Audit

## Purpose and users

Helps students and young earners track recurring subscriptions across billing cadences, toggle keep vs. cut items, evaluate 5-year compounded opportunity cost, and translate spending into hours of work.

## External references

- [Investor.gov Compound Interest Calculator](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) (technical benchmark): focus on correct local estimates, not investment advice.

- [Rocket Money recurring-bills guide](https://help.rocketmoney.com/en/articles/2185531-managing-your-bills-and-subscriptions) (competitive benchmark): support correcting manually entered bills instead of deleting and recreating them.
- [YNAB scheduled transaction editing](https://support.ynab.com/en_us/editing-and-deleting-scheduled-transactions-a-guide-Skru9yNJo) (workflow reference): separate editing an existing recurring item from adding one.

- [Investor.gov Compound Interest Calculator](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) — Standard monthly compounding reference for future-value projections of recurring savings.

## Verified baseline

- Implemented cadence normalization, 5-year opportunity cost, and wage-hours calculation in `apps/lycium-web/src/components/Utilities/subscriptionBudgetModel.ts`.
- Added local ledger (`lycium-subscription-budget-v1`) in `apps/lycium-web/src/components/Utilities/SubscriptionBudgetUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/subscriptionBudgetModel.test.ts`

## Next review

Verify responsive mobile cards and local storage reload persistence in Chromium.

## 2026-12-12 improvement pass

Existing subscriptions can be edited without losing Keep/Cut state. A deliberately cleared ledger stays empty after reload instead of restoring tutorial items. Storage remains local, without a bank connection. Next: export and billing-date research; parity unassessed.

Verification: standalone and Quick Tools on desktop Chromium/light and Pixel 7 Chromium/dark; TypeScript and static export passed. This is scoped workflow evidence, not an independent maturity evaluation.

## 2026-12-15 scoped refinement

Added a CSV export for all recurring items with cadence, billing amount, model-derived annualized cost, and keep/cut choice. Export text is quoted and spreadsheet formula prefixes are neutralized. Reorganized the recurring list and financial output into a labeled ledger and responsive summary cards.

Verification: targeted ESLint exits 0 with the existing local-storage hydration warning; `git diff --check` passes. Typecheck and rendered browser review remain pending because the local Next compile stalled and the browser transport closed; no tests were run.

## 2026-12-16 compact workflow follow-up

Persisted the impulse-cost input alongside the audit and handled missing or invalid return and work-hour inputs.

TypeScript and targeted tests checked. Picker grouping and checklist filtering were verified in the local browser; other browser interactions remain pending.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Explicit zero-cost plans were rejected despite a valid nonnegative recurring cost; distinguish blank from zero. Tiny positive rates rounded to zero in the annuity formula; use log1p/expm1 for stable compounding, show out-of-range projections rather than Infinity.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Native Math.log1p/expm1 on existing calculation model; no source or library added.

## 2026-12-29 bounded workflow correction

Existing recurring-cost audit references retained. Expose remaining monthly spend after Cut decisions; compute cut savings directly rather than subtracting two potentially huge totals (which lost small cut costs). No bank access or financial recommendations.

Implementation: native existing components and storage/model patterns; retained reference-only research, no upstream code copied, new dependency, or maturity/score change. Evidence: source inspection and dedicated browser regression in `e2e/dec29-business.spec.ts`; full integrated verification pending.


## 2027-01-02 scoped workflow refinement

Existing Rocket Money and YNAB recurring-ledger references remain appropriate. Removing an item can now be undone at its original position without resetting other edits. Malformed browser storage rows (null, non-numeric cost, bad cadence/decision, duplicate ID) could crash rendering or yield misleading totals. Validate entries before rendering, keep well-formed records, report discarded invalid rows, and wait until local restore finishes before enabling controls. [Wallos](https://github.com/ellite/Wallos/tree/5a398e00e0e0e654c4c6cbbc9e08c93f770810e1) reference-only commit 5a398e00: [delete endpoint](https://github.com/ellite/Wallos/blob/5a398e00e0e0e654c4c6cbbc9e08c93f770810e1/endpoints/subscription/delete.php) manages authenticated relational records, and [license](https://github.com/ellite/Wallos/blob/5a398e00e0e0e654c4c6cbbc9e08c93f770810e1/LICENSE.md) is GPL-3.0 terms, including corresponding-source obligations when distributing covered derivatives. PHP/SQLite and login/server requirements conflict with this local utility; transitive licenses, security and maintenance not audited because no source adopted. Existing browser-native model retained. Next: review total-range guard and import validation for larger ledgers.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
