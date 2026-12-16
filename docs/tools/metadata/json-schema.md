---
tool: json-schema
name: "JSON Schema Validator"
classification: utility
subject: "General"
route: /utilities/json-schema
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# JSON Schema Validator

## Purpose and users

Validate JSON data against the documented supported subset of JSON Schema keywords.

## 2026-12-15 scoped refinement

Added one-click formatting for valid schema and data JSON plus a restore-example action; parse failures are reported without replacing the editor contents. The editor actions and two-pane layout now adapt to narrow screens with Lycium theme tokens. The validator still explicitly lists unsupported keywords rather than implying full-draft compatibility.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added a downloadable JSON validation report for the supported schema subset.
- Grouped export and restore actions for compact layouts.
- TypeScript and targeted ESLint checked. Full JSON Schema draft support is outside this validator.
