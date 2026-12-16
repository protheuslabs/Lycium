---
tool: routine-builder
name: "Routine Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/routine-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Routine Builder

## Purpose and users

Build a timed sequence of routine steps, mark progress, and reset the checklist for another run.

## 2026-12-15 scoped refinement

Routine steps can be moved up or down, preserving user-selected execution order. Local-state loading now completes before writing to the saved routine. Added duration/completion summary, progress indicator, accessible complete/reorder actions, and responsive step cards.

Verification: targeted ESLint exited 0 with the existing hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.
