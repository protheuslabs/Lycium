---
tool: api-studio
name: "API Studio"
classification: utility
subject: "General"
route: /utilities/api-studio
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# API Studio

## Purpose and users

Send user-directed HTTP requests from the browser and inspect the response; endpoint CORS policy can limit access.

## 2026-12-15 scoped refinement

Requests can now be cancelled while in flight; accepted endpoint protocols are HTTP and HTTPS, and headers must parse as a JSON object. Response headers are inspectable and the response body can be copied. Reworked request, editor, and response panels for responsive layouts and accessible status presentation.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added HEAD and PATCH requests, disabled the body editor for methods whose bodies this tool omits, and abort in-flight requests when the tool unmounts. Duration now includes response-body reading.
- Replaced the expanding response-header section with compact Body/Headers views and refined the request/editor layout for narrow containers. Request fields have accessible labels.
- TypeScript and targeted ESLint passed; the local page layout was inspected. No automated tests or external HTTP requests were run. Browser CORS rules still govern which response headers are exposed.
