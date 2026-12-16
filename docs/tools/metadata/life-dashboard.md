---
tool: life-dashboard
name: "Life Dashboard"
classification: utility
subject: "General"
route: /utilities/life-dashboard
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Life Dashboard

## Purpose and users

Keep a daily focus, three priorities, and an energy check-in visible alongside quick links to related tools.

## 2026-12-15 scoped refinement

Added completion checkboxes and a progress indicator for the three daily priorities. Dashboard state now waits for local-storage hydration; entries with a saved date from a previous day reset, while legacy undated state is retained once and migrated. Replaced scattered utility-specific styling with responsive theme-token cards and link tiles.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.
