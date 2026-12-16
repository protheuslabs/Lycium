---
tool: json-studio
name: "JSON Studio"
classification: utility
subject: "General"
route: /utilities/json-studio
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# JSON Studio

## Purpose and users

Format, minify, inspect, search, and export JSON locally in the browser.

## 2026-12-15 scoped refinement

Added bounded local `.json` file import (5 MB maximum), loading text into the editor even when invalid so the inline parser can guide corrections. Refined editor/inspector sizing and toolbar presentation for responsive use. Existing JSON Pointer inspection and clipboard behavior remain in place.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
