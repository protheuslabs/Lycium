---
tool: api-studio
name: "API Studio"
classification: utility
subject: "General"
route: /utilities/api-studio
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-27
reference_minimum: 5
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

### Dec 27, 2026 — request fidelity and response transfer
- Reproduced by source: non-string JSON values passed object validation and Fetch could coerce them into unexpected text; now string-only header values are validated before sending. Blank header JSON still means no headers.
- Response formatting is useful for reading but previously changed copied JSON bytes; the Copy raw body action retains actual response text separately, with error/cancel text not offered as an HTTP body. Duration and copy feedback reset between attempts. Requests remain browser-local, subject to CORS; no credentials or headers persisted.
- First-party workflow references reviewed today: [Postman request headers](https://learning.postman.com/docs/use/send-requests/create-requests/headers/) (competitive/workflow, explicit names/values), [Postman response structure](https://learning.postman.com/docs/use/send-requests/response-data/responses) (workflow, separate body/header views), [MDN Headers constructor](https://developer.mozilla.org/en-US/docs/Web/API/Headers/Headers) (technical standard, string values). Existing browser Fetch/Headers sufficient; no new dependency or source reuse.
- Added model validation and intercepted synthetic HTTP browser workflow in `dec27-studios.spec.ts`; exact integrated verification pending. Next: explicit query parameter editing and saved requests with opt-in secret handling; no parity/quality score claim.

## External references

- [HTTPie Web & Desktop](https://httpie.io/docs/desktop) (competitive/workflow; first-party documentation reviewed 2026-12-27, not executed). Request tabs and collections, copy as CLI commands, structured export and preview modes; review portable request export with explicit secret exclusion and non-destructive draft tabs.
- [Postman](https://learning.postman.com/docs/use/send-requests/create-requests/create-requests) (competitive; first-party page reviewed 2026-12-27, not executed). Compose method, parameters, headers and body, then save requests to collections; prioritize explicit parameter editing and local saved requests without storing secrets by default.
- [Bruno](https://docs.usebruno.com/introduction/quick-start) (competitive; first-party page reviewed 2026-12-27, not executed). Collection-first API request workflow; consider portable local collections and reproducible saved request configurations.
- [Hoppscotch](https://hoppscotch.io/) (competitive; first-party page reviewed 2026-12-27, not executed). Browser API client emphasizes quick requests and analysis; benchmark low-friction request and response panes while making CORS limitations explicit.
- [curl](https://curl.se/docs/httpscripting.html) (technical reference only; first-party page reviewed 2026-12-27, not executed). Documented method/body/header request recipes; consider a reviewable export of nonsecret request parameters; no code or license evaluated.
- [Postman response structure](https://learning.postman.com/docs/use/send-requests/response-data/responses) (workflow; first-party page reviewed 2026-12-27, not executed). Body and headers are separate; preserve raw response independently of formatted presentation.
