---
tool: markdown-editor
name: "Markdown Editor"
classification: utility
subject: "Study & Teaching"
route: /utilities/markdown-editor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Markdown Editor

## Purpose and users

Write Markdown, inspect a synchronized text preview, and copy or export `.md` content.

## 2026-12-15 scoped refinement

Added selection-aware toolbar actions for bold, italic, inline code, links, and list prefixes. The toolbar returns focus to the editor and selects placeholder text when there was no selection. Refined source/preview sizing and mobile stacking. The preview remains a plain-text view; no HTML rendering dependency was added.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
