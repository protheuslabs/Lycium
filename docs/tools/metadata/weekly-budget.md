---
tool: weekly-budget
name: "Weekly Budget Planner"
classification: utility
subject: "Business & Finance"
route: /utilities/weekly-budget
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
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

## External references

- [Goodbudget](https://goodbudget.com/help/customize-your-goodbudget/weekly-and-more/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Supports weekly and monthly envelope periods; benchmark independently named weekly allocations with a clear period boundary.
- [YNAB](https://support.ynab.com/en_us/getting-started-categories-in-ynab-rkWG3rp6x) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Budget categories organize available funds; compare editable category totals and cash allocation without introducing bank integration.
- [EveryDollar](https://everydollar.help.ramseysolutions.com/hc/en-us/articles/22368992992397-Differences-Between-Planned-Spent-and-Remaining) — **competitive/interaction, reviewed 2026-12-27 via first-party documentation/public product page.** Distinguishes planned, spent and remaining values; compare visible summary labels and actual expense reconciliation.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2026-12-30 scoped workflow pass

Preserve intentionally blank income and savings across reload instead of replacing them with seeded example values. Existing Goodbudget/YNAB reconciliation and local persistence workflow; export stays disabled until complete. Existing internal download/state primitives reused; references reviewed previously via first-party documentation, no new competitor hands-on claim, new dependencies or upstream code copied. Added targeted desktop/mobile synthetic acceptance in `e2e/dec30-business.spec.ts`; shared model tests in `dec30BusinessModel.test.ts`. Integrated build and release verification pending; no rating or maturity promotion.
