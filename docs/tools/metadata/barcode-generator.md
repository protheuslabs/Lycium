---
tool: barcode-generator
name: "Barcode Generator"
classification: utility
subject: "General"
route: /utilities/barcode-generator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Barcode Generator

## Purpose and users

Create Code 39 barcodes from supported text for download and printing.

## 2026-12-15 scoped refinement

Added PNG export alongside SVG, with a high-resolution canvas render; export errors are shown inline. Improved the preview's bounded horizontal scrolling and responsive controls. Symbology remains Code 39 with the displayed character limits.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
