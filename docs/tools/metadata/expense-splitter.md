---
tool: expense-splitter
name: "Group Expense Splitter"
classification: utility
subject: "Business & Finance"
route: /utilities/expense-splitter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-12
---

# Group Expense Splitter

## Purpose and users

Lets roommates, dorm groups, and trip teammates log shared expenses with optional tax/tip percentages and settle up using minimum transfers, persisted locally with zero account required.

## External references

- [Splitwise help](https://kb.splitwise.com/getting-started/how-do-i-use-splitwise) (competitive benchmark): add expenses with an explicit payer and split.
- [Tricount split workflow](https://www.tricount.com/en-us/features/custom-split-expenses) (workflow reference): choose who takes part, rather than silently distributing a bill to everyone.

- [Federal Reserve: Payments & Settlement Concepts](https://www.federalreserve.gov/paymentsystems.htm) — General context for bilateral netting and exact cent-level rounding conventions.

## Verified baseline

- Implemented exact cent-level net balance calculation and greedy minimum-transfer matching in `apps/lycium-web/src/components/Utilities/expenseSplitterModel.ts`.
- Added persisted ledger UI (`lycium-expense-splitter-v1`) and summary copy in `apps/lycium-web/src/components/Utilities/ExpenseSplitterUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/expenseSplitterModel.test.ts`

## Next review

Verify Quick Tools popover layout and copy action in a live browser session.

## 2026-12-12 improvement pass

A saved or expanded roster now informs new all-person drafts without changing prior expenses or explicit subsets. Empty split selection requires a deliberate choice instead of silently charging everyone. Ledger storage remains browser-local; no payments or network calls added. Next: assess unequal splits and ledger portability; parity unassessed.

Verification: standalone and Quick Tools on desktop Chromium/light and Pixel 7 Chromium/dark; TypeScript and static export passed. This is scoped workflow evidence, not an independent maturity evaluation.

## 2026-12-15 scoped refinement

Added a formula-safe CSV export of the current expense ledger, including payer, base and tax/tip-adjusted totals, and split participants. The existing exact-cent settlement model remains authoritative. Reworked the ledger, group total, per-person credit/debit balances, and settlement summary into responsive, visually distinct panels; the add-person control now supports Enter and clearer group-member labeling.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. Full typecheck and rendered browser review remain pending because local Next compilation stalled and the browser transport closed; no tests were run.

## 2026-12-16 utility follow-up

Compact selection controls select or clear all participants for an expense.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## 2026-12-24 correctness pass

Verified $1 with a 0.5% tax/tip previously totaled $1.00 instead of $1.01; malformed percentage was silently treated as zero. Existing settlement and CSV now share one decimal-ratio total, rounded once; finite and positive range checks reject unrepresentable or oversized ledger totals and invalid rates. An invalid saved ledger remains editable and does not display misleading settlement results. No payments or dependencies added. Next: unequal splits and independent full-route review.

Verification: three new scoped production-mode component workflows failed on exact main a3c1c7c and passed on the candidate in Chromium desktop and Pixel 7 (6/6); 10 targeted model tests and scoped strict TypeScript passed. Full application build and standalone/Quick Tools hosted checks pending; no maturity promotion.


## 2026-12-28 scoped workflow refinement

Splitwise/Tricount documented payer and participants workflows remain relevant. Existing ledger could leave an invisible stale edit when its expense was deleted, and the settlement model silently omitted unknown payers or fell back to the full group with invalid split data. Active edit is canceled only when its own row is removed; model rejects invalid payer/participant assignments, and the repair form requires a valid payer and explicit split. Existing local settlement model and controls reused; no dependencies. Targeted model tests and route coverage; production verification pending.


## 2027-01-02 scoped workflow refinement

Existing Splitwise and Tricount direct workflow references guide ledger correctness. User could not correct a member spelling without changing identity; rename preserves participant ID, splits and balances. Deleting a mistaken expense had no recovery; undo the last deletion at its original order, preserving other changes and revalidating the ledger. Local-only data; no payment functionality. [I Hate Money](https://github.com/spiral-project/ihatemoney/tree/ebe09497bc4c202ffcfae93b51263a8e70f1c77c), reference-only, commit ebe09497: reviewed [budget tests](https://github.com/spiral-project/ihatemoney/blob/ebe09497bc4c202ffcfae93b51263a8e70f1c77c/ihatemoney/tests/budget_test.py) for member IDs, bill edit/delete and balances, [license](https://github.com/spiral-project/ihatemoney/blob/ebe09497bc4c202ffcfae93b51263a8e70f1c77c/LICENSE) permits redistribution with copyright/disclaimer and non-endorsement terms (also includes an optional beer encouragement), and [manifest](https://github.com/spiral-project/ihatemoney/blob/ebe09497bc4c202ffcfae93b51263a8e70f1c77c/pyproject.toml) requires Python >=3.11 and Flask/SQLAlchemy. Transitive dependencies, maintenance/security and browser portability not audited; unsuitable as direct browser-only dependency, no code adopted. Next: assess weighted splits and settlement audit history.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
