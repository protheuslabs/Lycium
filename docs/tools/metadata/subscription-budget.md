---
tool: subscription-budget
name: "Subscription and Work-Hours Audit"
classification: utility
subject: "Business & Finance"
route: /utilities/subscription-budget
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Subscription and Work-Hours Audit

## Purpose and users

Helps students and young earners track recurring subscriptions across billing cadences, toggle keep vs. cut items, evaluate 5-year compounded opportunity cost, and translate spending into hours of work.

## External references

- [Investor.gov Compound Interest Calculator](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) — Standard monthly compounding reference for future-value projections of recurring savings.

## Verified baseline

- Implemented cadence normalization, 5-year opportunity cost, and wage-hours calculation in `apps/lycium-web/src/components/Utilities/subscriptionBudgetModel.ts`.
- Added local ledger (`lycium-subscription-budget-v1`) in `apps/lycium-web/src/components/Utilities/SubscriptionBudgetUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/subscriptionBudgetModel.test.ts`

## Next review

Verify responsive mobile cards and local storage reload persistence in Chromium.
