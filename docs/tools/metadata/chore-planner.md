---
tool: chore-planner
name: "Chore Planner"
classification: utility
subject: "General"
route: /utilities/chore-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Chore Planner

## Purpose and users

Maintain a browser-local household or dorm checklist grouped by daily, weekly, and monthly cadence.

## 2026-12-15 scoped refinement

Added cadence filtering and a completion progress bar with a reset-completed action. The checklist uses accessible completion state and clearer responsive rows. Local-storage persistence now waits for saved state to load.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 planner editing refinement

Added inline title and cadence editing with compact save/cancel controls. Edits retain completion status.

Verification includes deterministic edit validation and desktop/mobile browser persistence checks.
