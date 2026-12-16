---
tool: text-expander
name: "Text Expander"
classification: utility
subject: "Study & Teaching"
route: /utilities/text-expander
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Text Expander

## Purpose and users

Save, search, copy, and remove reusable text snippets locally.

## 2026-12-15 scoped refinement

Added JSON library export and collision-safe shortcut generation (a numeric suffix is added when a shortcut is already used). Local writes now wait for saved snippets to hydrate. Refined the search/export bar, snippet cards, and narrow-screen layout.

Verification: targeted ESLint exited 0 with the existing hydration warning; `git diff --check` passed. No tests or rendered browser review were run.
