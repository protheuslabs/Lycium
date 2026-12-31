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

### Additional benchmarks — 2026-12-28

- [Insomnia request builder](https://developer.konghq.com/insomnia/requests/) — competitive/workflow (API developers). Its separate path parameters, headers, request-body formats and response settings encourage editing the structured request without manual URL concatenation; its collection/import flow also demonstrates how to preserve reusable requests. Desktop capabilities and non-HTTP protocols are outside current Lycium scope.
- [VS Code REST Client](https://marketplace.visualstudio.com/items?itemName=Humao.rest-client) — workflow/interoperability (developers working alongside source code). Plain-text HTTP files and named variable placeholders make requests repeatable and reviewable; add a deliberately redacted request export rather than exporting live credentials. Editor-extension networking is not equivalent to browser Fetch.
- [Swagger UI](https://swagger.io/open-source/swagger-ui/) — competitive/technical reference (consumers of documented APIs). Parameters, examples, execution and the returned response are colocated within each API operation. Consider a future local OpenAPI import that prepares a request only, with explicit confirmation before network execution; see [documented CORS limitations](https://swagger.io/docs/open-source-tools/swagger-ui/usage/cors/). No spec import or execution runner is claimed today.

## Reference enrichment — 2026-12-28

Reviewed first-party documentation/public product descriptions, not authenticated or hands-on testing. The primary benchmark is a browser-local HTTP debugging client, not an enterprise API design, mock-server, or monitoring suite.


### Scope-based workflow comparison and next acceptance checks

Source audit at Lycium commit `26d690e1`: `ApiStudioUtility.tsx` uses Fetch, supported method and body rules, cancellable requests and a separate raw response; `apiStudioRequest.ts` checks string-only header JSON; `apiStudioRequest.test.ts` contains deterministic regressions. The associated quality record remains unevaluated; no live endpoint was contacted during this review.

| Rank | Workflow and benchmark | Lycium source state / acceptance check |
| --- | --- | --- |
| 1 | Compose repeated/encoded query parameters (Insomnia, Postman) | Raw URL entry works; no structured query editor. Edit a URL containing duplicate keys, empty values, Unicode and a fragment; intercepted request must preserve semantics and must not double-encode. |
| 2 | Save and reproduce a request (Bruno, HTTPie, VS Code REST Client) | Request component state is ephemeral. Save/reopen a named request and export a reviewable recipe; authorization/cookie/API-key-like fields and explicit secret substitutions excluded by default; no automatic replay. |
| 3 | Distinguish HTTP status from network/CORS failure (Swagger UI, Postman) | Status, duration, headers and raw body exist. Test success, non-2xx, empty body, abort and Fetch rejection; clearly explain inaccessible headers/CORS without implying an HTTP response arrived. Test desktop/mobile and keyboard-only. |
| 4 | Local contract-driven parameter setup (Swagger UI) | Missing; only consider after core request workflow. Import a bounded synthetic specification without executing it; explicitly select operation, inspect generated URL/body, then send once. |

## Open-Source Implementations

- **Swagger UI 5.36.0**, [repository at acef15d194213cf3be83c5f0dbed5036b6544eda](https://github.com/swagger-api/swagger-ui/tree/acef15d194213cf3be83c5f0dbed5036b6544eda) (upstream commit 2026-12-21; source and license reviewed 2026-12-28). [Actual Apache-2.0 license](https://github.com/swagger-api/swagger-ui/blob/acef15d194213cf3be83c5f0dbed5036b6544eda/LICENSE) and NOTICE require preservation of appropriate notices and attribution, marking modified files, and observing patent/trademark terms on redistribution. Inspect `src/core/components/execute.jsx`, `src/core/plugins/request-snippets/fn.js`, and `test/e2e-playwright/features/oas3-user-edit-request-body-flows.spec.ts` for sent-versus-displayed request fidelity and body editing. React/browser-oriented; still CORS-limited. Reference-only complete application candidate: no installation, fork, copied code or dependency adoption. The exact dependency tree (including swagger-client, DOMPurify, React and telemetry-related @scarf/scarf), transitive licenses, security advisories and static-install footprint have not been cleared. Retain built-in Fetch and validated local helper until spec-driven workflow justifies an isolated integration experiment; never use this comparison to bypass browser network safeguards.

### Dec 29, 2026 — scoped workflow correction

HTTP method fidelity: OPTIONS is now selectable for endpoint capability discovery; DELETE no longer silently discards an explicitly entered payload. Existing Postman/Insomnia request composition and HTTPie/curl method/body references direct this change; browser Fetch remains sufficient, no new dependency or secret storage. Browser fixture asserts outgoing OPTIONS and DELETE method/body, not a live external API; CORS limitations remain. No assessment score or maturity promotion.

## 2026-12-31 scoped refinement

- Postman's response-view benchmark and existing Swagger UI reference informed two request-fidelity fixes: explicitly entered whitespace-only text now reaches Fetch unchanged, and raw response has its own view instead of only clipboard access to bytes behind a formatted JSON display.
- Reference-only Swagger UI; browser Fetch remains appropriate for this scoped fix, without new dependencies, copied source or network/CORS changes. Raw means the unformatted decoded response text, not binary transfer bytes.
- Focused request helper tests passed; new browser-intercepted synthetic request/response scenario awaits shared production-export verification. No maturity or parity promotion.
