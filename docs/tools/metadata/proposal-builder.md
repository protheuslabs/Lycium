---
tool: proposal-builder
name: "Proposal Builder"
classification: utility
subject: "Business & Finance"
route: /utilities/proposal-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Proposal Builder

## External references

- [SCORE proposal budget guidance](https://www.score.org/ma/boston/business-education/nonprofits-what-do-i-need-a-grant-proposal-3/) — Describes project budgets in grant proposals; used as a reference for clear cost breakdowns.

## 2026-12-16 compact workflow follow-up

Added editable line items, labeled responsive fields and Markdown download with clipboard error feedback.

TypeScript and targeted tests checked. Scenario creation and KPI editing verified in the local browser; other interactions remain pending.

## 2026-12-27 reference-driven workflow pass

- Workflow reference: [PandaDoc quote builder migration](https://support.pandadoc.com/en/articles/14019817-pricing-tables-are-moving-to-quote-builder-at-no-cost), reviewed 2026-12-27; item quantities and price totals are standard quote fields. No external source copied.
- Added whole positive quantities to line items, included in download/copy.
- Exact cents accounting, invalid empty or fractional-cent amounts block totals/exports rather than silently rounding individual prices. Flat dollar items remain supported (quantity defaults to one). No tax or signature workflow.

Verification: targeted deterministic tests in dec27-business.test.ts and existing pricing/scenario model tests pass (10 total across three files); exact browser cases in dec27-business.spec.ts awaiting combined run. No score or maturity promotion.
