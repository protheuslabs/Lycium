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
