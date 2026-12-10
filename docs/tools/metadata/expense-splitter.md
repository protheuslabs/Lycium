---
tool: expense-splitter
name: "Group Expense Splitter"
classification: utility
subject: "Business & Finance"
route: /utilities/expense-splitter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Group Expense Splitter

## Purpose and users

Lets roommates, dorm groups, and trip teammates log shared expenses with optional tax/tip percentages and settle up using minimum transfers, persisted locally with zero account required.

## External references

- [Federal Reserve: Payments & Settlement Concepts](https://www.federalreserve.gov/paymentsystems.htm) — General context for bilateral netting and exact cent-level rounding conventions.

## Verified baseline

- Implemented exact cent-level net balance calculation and greedy minimum-transfer matching in `apps/lycium-web/src/components/Utilities/expenseSplitterModel.ts`.
- Added persisted ledger UI (`lycium-expense-splitter-v1`) and summary copy in `apps/lycium-web/src/components/Utilities/ExpenseSplitterUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/expenseSplitterModel.test.ts`

## Next review

Verify Quick Tools popover layout and copy action in a live browser session.
