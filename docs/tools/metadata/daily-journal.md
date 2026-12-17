---
tool: daily-journal
name: "Daily Journal"
classification: utility
subject: "Study & Teaching"
route: /utilities/daily-journal
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Daily Journal

## Purpose and users

Write private, browser-local reflections keyed by local calendar date.

## 2026-12-15 scoped refinement

Added previous-day, next-day, and return-to-today controls. Prompt buttons now avoid inserting an exact prompt already present in that entry. The writing surface and date/prompt toolbar use responsive theme-token styling.

Verification: targeted ESLint exited 0 without diagnostics; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 utility follow-up

A recorded-entry selector jumps directly to a saved date.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.
