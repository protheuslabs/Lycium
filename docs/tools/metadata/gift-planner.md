---
tool: gift-planner
name: "Gift Planner"
classification: utility
subject: "General"
route: /utilities/gift-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Gift Planner

## Purpose and users

Track gift ideas by recipient with a planned budget and purchased state in local browser storage.

## 2026-12-15 scoped refinement

Added formula-safe CSV export with recipient, idea, budget, and purchase state; added planned, purchased, and remaining budget summaries. Guarded local-storage writes until saved data is loaded, and improved the responsive ledger with explicit purchase-toggle state.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 planner editing refinement

Added inline recipient, idea and budget editing with compact controls. Edits preserve purchase status and update budget totals. Guarded initial form interaction until local state is ready.

Verification includes deterministic edit validation and desktop/mobile browser persistence checks.

## 2026-12-26 reference-guided pass

Filter gifts by purchase status and choose a recipient to inspect their planned/purchased/remaining totals independently of status filtering. CSV remains a complete ledger.

Reference workflow evidence (first-party documentation, reviewed Dec 26): [Giftster Shopping List](https://help.giftster.com/article/99-how-to-use-my-shopping-list) separates intended purchases from completed purchases; [GiftTracker](https://gifttracker.net/) documents per-recipient budget and progress. Review documentation only; no account workflow performed.

Open-source implementation decision: [OpenWish](https://github.com/mitch-b/OpenWish/tree/fea29618c2f917f903ad284c4d86967a4b63189d), [Apache-2.0 license](https://github.com/mitch-b/OpenWish/blob/fea29618c2f917f903ad284c4d86967a4b63189d/LICENSE), README gift-plan section, describes grouped gift budgets and shopping progress. Reference only: ASP.NET/Blazor, PostgreSQL and account-based deployment do not fit a browser-local React utility. No code or dependencies reused; upstream dependency terms not reviewed because no adoption. Existing local React components and storage formats retained; no new dependencies or licensing obligations.

Acceptance: all 10 desktop/mobile cases in `e2e/dec26-household.spec.ts` passed using minified React component fixtures (not native routes). Combined build, hosted CI, actual route and production verification pending. No maturity promotion.

## External references

- [Giftster Shopping List](https://help.giftster.com/article/99-how-to-use-my-shopping-list)
- [GiftTracker](https://gifttracker.net/)


## 2026-12-30 workflow correction

Add an explicit matching-gifts CSV export respecting recipient, status and search; retain the existing complete ledger export. Giftster and GiftTracker references distinguish recipient budgets and purchase progress.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
