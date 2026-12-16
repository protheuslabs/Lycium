---
tool: weekly-budget
name: "Weekly Budget Planner"
classification: utility
subject: "Business & Finance"
route: /utilities/weekly-budget
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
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
