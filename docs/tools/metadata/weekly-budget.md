---
tool: weekly-budget
name: "Weekly Budget Planner"
classification: utility
subject: "Business & Finance"
route: /utilities/weekly-budget
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Weekly Budget Planner

## Purpose and users

Allocate weekly income across savings goals and expenses, with a local browser-stored budget.

## Verified baseline

- Income, savings goal, and expense records use `lycium-weekly-budget-v1` in `apps/lycium-web/src/components/Utilities/WeeklyBudgetUtility.tsx`.
- Remaining amount is income minus savings goal and recorded expenses.

## 2026-12-15 scoped refinement

Added a formula-safe CSV export containing income, savings goal, expense lines, total spend, and remaining amount. Guarded local-storage persistence until saved state is loaded. Added a spending progress bar measured against income after the savings goal and clearer responsive summary and expense cards.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-27 reference-driven workflow pass

- Workflow reference: [CFPB spending assessment](https://www.consumerfinance.gov/owning-a-home/prepare/assess-your-spending/), reviewed 2026-12-27; review and reconcile weekly expenses and savings rather than replacing entries.
- Inline expense amount/name editing with cancel preserves record identity and saves through existing local storage.
- Exact cents totals, incomplete/negative inputs show actionable feedback and disable CSV; no fictitious zero when input is blank. Existing local storage schema retained, no bank integration.

Verification: targeted deterministic tests in dec27-business.test.ts and existing pricing/scenario model tests pass (10 total across three files); exact browser cases in dec27-business.spec.ts awaiting combined run. No score or maturity promotion.
