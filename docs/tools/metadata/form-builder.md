---
tool: form-builder
name: "Form Builder"
classification: utility
subject: "General"
route: /utilities/form-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Form Builder

## Purpose and users

Compose a simple form from common input types and export its field configuration as JSON.

## 2026-12-15 scoped refinement

New fields can be marked required, and the preview reflects native browser required validation for the supported input types. The title bar, field composer, and preview now use responsive theme-token layouts.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
