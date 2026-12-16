---
tool: idea-incubator
name: "Idea Incubator"
classification: utility
subject: "Study & Teaching"
route: /utilities/idea-incubator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Idea Incubator

## Purpose and users

Capture ideas, rank by impact relative to effort, and move them through exploration stages.

## 2026-12-15 scoped refinement

Added stage filters, per-stage counts, and a clear empty state; ideas remain ranked by impact/effort within the selected stage. Local persistence waits for hydration. Reworked the capture form, filter controls, and cards for responsive theme consistency.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; whitespace check pending. No tests or rendered browser review were run.
