---
tool: api-studio
name: "API Studio"
classification: utility
subject: "General"
route: /utilities/api-studio
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# API Studio

## Purpose and users

Send user-directed HTTP requests from the browser and inspect the response; endpoint CORS policy can limit access.

## 2026-12-15 scoped refinement

Requests can now be cancelled while in flight; accepted endpoint protocols are HTTP and HTTPS, and headers must parse as a JSON object. Response headers are inspectable and the response body can be copied. Reworked request, editor, and response panels for responsive layouts and accessible status presentation.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
