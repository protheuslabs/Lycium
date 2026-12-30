---
tool: sop-builder
name: "SOP Builder"
classification: utility
subject: "Business & Finance"
route: /utilities/sop-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# SOP Builder

## External references

- [Process Street workflow run](https://www.process.st/help/docs/getting-started-10-minute-workflow-run/) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Create structured tasks once and run them repeatedly; preserve procedure text when resetting completion.
- [Checkvist](https://checkvist.com/pricing) — workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Checklist export and Markdown interoperability; enable portable SOP text independent of clipboard permission.

- [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) — Documents origin-scoped browser persistence.

## 2026-12-16 compact workflow follow-up

Added editable and reorderable steps, completion progress and hydration-safe local saving.

TypeScript and targeted tests checked. Scenario creation and KPI editing verified in the local browser; other interactions remain pending.


## 2026-12-27 scoped workflow improvement

Reference review (first-party docs, not hands-on competitor testing, 2026-12-27): [Process Street](https://www.process.st/help/docs/getting-started-10-minute-workflow-run/) — repeatable checklist runs; [Checkvist](https://checkvist.com/pricing) — Markdown and export workflow reference.

Reset completion without clearing procedure text, and download Markdown independently of clipboard permission. No multi-run history, shared assignment, or sync. Test checked Markdown download, reset, reload.

Implementation decision: small corrections to existing browser-local state, date fields, and export patterns; no upstream code or dependency reused. No rating changes. Acceptance: `e2e/dec27-workflow.spec.ts`; local combined browser verification pending.

## 2026-12-30 scoped workflow pass

Undo the last removed procedure step at its original position, preserving its completion and later checklist changes. Process Street repeatable checklist runs and Checkvist editing workflow. Existing internal download/state primitives reused; references reviewed previously via first-party documentation, no new competitor hands-on claim, new dependencies or upstream code copied. Added targeted desktop/mobile synthetic acceptance in `e2e/dec30-business.spec.ts`; shared model tests in `dec30BusinessModel.test.ts`. Integrated build and release verification pending; no rating or maturity promotion.
