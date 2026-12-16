---
tool: memory-palace
name: "Memory Palace Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/memory-palace
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Memory Palace Builder

## Purpose and users

Associate facts with memorable locations and visual cues, then practice retrieval.

## 2026-12-15 scoped refinement

Recall mode now requires an explicit reveal action instead of relying on hover, and supports a session-only Remembered/Review again self-rating. Toggling the mode starts a fresh rating session. Persistence waits for local-storage hydration. Reworked station cards and responsive entry controls with theme tokens.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.
