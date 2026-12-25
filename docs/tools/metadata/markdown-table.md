---
tool: markdown-table
name: "Markdown Table Generator"
classification: utility
subject: "General"
route: /utilities/markdown-table
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Markdown Table Builder

## 2026-12-16 scoped refinement

- Added column alignment and safe escaping of Markdown pipes, backslashes and line breaks.
- Added compact row and column removal controls alongside the existing add actions.
- TypeScript and targeted ESLint checked. Browser layout remains unverified.

## 2026-12-25 scoped workflow pass

Added CSV/TSV paste import, including quoted commas, Markdown download, and local persistence of the current table. The editor now keeps the table inside a horizontal scroller on narrow screens. Rendering stays in the existing local model. No new dependency.
