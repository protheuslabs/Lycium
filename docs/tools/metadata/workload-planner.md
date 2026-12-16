---
tool: workload-planner
name: "Workload Planner"
classification: utility
subject: "Study & Teaching"
route: /utilities/workload-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Workload Planner

## Purpose and users

Compare weekly commitments with daily available hours to identify overloaded days.

## 2026-12-15 scoped refinement

Commitment hours can now be edited in place, and new entries are constrained to 0.25–24 hours. Daily capacity is clamped to 1–24 hours. Local-storage writes wait for hydration to preserve saved schedules. The summary, daily load bars, commitment rows, and form now use responsive Lycium theme styling.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.
