---
tool: scenario-planner
name: "Scenario Planner"
classification: utility
subject: "Business & Finance"
route: /utilities/scenario-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Scenario Planner

## External references

- [Excel Scenario Manager](https://support.microsoft.com/en-us/excel/switch-between-various-sets-of-values-by-using-scenarios) — workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Saved named input sets and scenario summary reports; compare assumptions and outcomes side by side.
- [LibreOffice Calc scenarios](https://help.libreoffice.org/latest/en-US/text/scalc/guide/scenario.html) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Named selectable value sets for what-if analysis; offer clear current-scenario selection and copyable comparison summaries.

- [OpenStax expected value](https://openstax.org/books/contemporary-mathematics/pages/7-11-expected-value) — Explains expected value as a weighted sum.

## 2026-12-16 compact workflow follow-up

Added scenario creation and removal, explicit normalized weighting, responsive cards and copyable summaries.

TypeScript and targeted tests checked. Scenario creation and KPI editing verified in the local browser; other interactions remain pending.

## 2026-12-27 reference-driven workflow pass

- Workflow reference: [Excel Scenario Manager](https://support.microsoft.com/en-us/excel/switch-between-various-sets-of-values-by-using-scenarios), reviewed 2026-12-27; saving and returning to named assumption sets. No external source copied.
- Added normalized loss probability and range of positive-weight outcomes; zero-weight estimates do not inflate risk; probability refers to negative outcomes, not every outcome below expected value.
- Browser-local editable scenario drafts now survive reload. No imported datasets or probability distributions.

Verification: targeted deterministic tests in dec27-business.test.ts and existing pricing/scenario model tests pass (10 total across three files); exact browser cases in dec27-business.spec.ts awaiting combined run. No score or maturity promotion.

## 2026-12-30 scoped workflow pass

Download a plain-text summary independent of clipboard permissions, including normalized weight, possible outcome range and loss probability. Excel Scenario Manager and LibreOffice Calc scenario report references; incomplete estimates are explicitly flagged. Existing internal download/state primitives reused; references reviewed previously via first-party documentation, no new competitor hands-on claim, new dependencies or upstream code copied. Added targeted desktop/mobile synthetic acceptance in `e2e/dec30-business.spec.ts`; shared model tests in `dec30BusinessModel.test.ts`. Integrated build and release verification pending; no rating or maturity promotion.
