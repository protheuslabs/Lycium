---
tool: personal-wiki
name: "Personal Wiki"
classification: utility
subject: "Study & Teaching"
route: /utilities/personal-wiki
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Personal Wiki

## Purpose and users

Create interlinked browser-local knowledge pages with `[[wikilink]]` navigation.

## 2026-12-15 scoped refinement

Page search now matches both titles and body text, and all pages can be exported as one Markdown document. Writes wait for saved-page hydration to avoid replacing an existing wiki with the initial template. Refined the sidebar/editor layout and mobile page navigation using theme tokens.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; whitespace check pending. No tests or rendered browser review were run.
