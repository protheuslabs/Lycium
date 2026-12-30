---
tool: json-schema
name: "JSON Schema Validator"
classification: utility
subject: "General"
route: /utilities/json-schema
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# JSON Schema Validator

## Purpose and users

Validate JSON data against the documented supported subset of JSON Schema keywords.

## 2026-12-15 scoped refinement

Added one-click formatting for valid schema and data JSON plus a restore-example action; parse failures are reported without replacing the editor contents. The editor actions and two-pane layout now adapt to narrow screens with Lycium theme tokens. The validator still explicitly lists unsupported keywords rather than implying full-draft compatibility.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added a downloadable JSON validation report for the supported schema subset.
- Grouped export and restore actions for compact layouts.
- TypeScript and targeted ESLint checked. Full JSON Schema draft support is outside this validator.


## External references

- [JSON Schema validation draft 7](https://json-schema.org/draft-07/json-schema-validation) (standard) and [JSON Schema type documentation](https://json-schema.org/understanding-json-schema/reference/type) (workflow). [Ajv](https://github.com/ajv-validator/ajv) (competitive implementation): schema validation and all-errors mode.

- [Hyperjump JSON Schema](https://github.com/hyperjump-io/json-schema) — technical / reference only; Documents multiple versions and structured validation; compare draft detection and clear unsupported-keyword feedback against the existing validator. No dependency decision.
- [Python jsonschema](https://python-jsonschema.readthedocs.io/en/stable/) — technical / reference only; Documents iteration over validation errors and failing property paths; use independent fixtures for errors, locations, and draft-specific behavior (not a browser dependency).

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: A cap shared by warnings and errors could report invalid data as valid; bound each independently. Reject malformed supported keyword declarations rather than silently ignoring invalid numeric, count, required, properties, enum and nested-schema forms. Unsupported draft keywords remain warned, not implemented.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Ajv pinned [7631d52](https://github.com/ajv-validator/ajv/tree/7631d52e32ab0819186e2423c1acd4fd48cc84c0), [MIT license](https://github.com/ajv-validator/ajv/blob/7631d52e32ab0819186e2423c1acd4fd48cc84c0/LICENSE), [schema compile validation](https://github.com/ajv-validator/ajv/blob/7631d52e32ab0819186e2423c1acd4fd48cc84c0/lib/compile/validate/index.ts). Reference only; full draft compiler and code-generation/CSP/bundle review deferred, dependency licenses not assessed for adoption. Reuse existing bounded subset; no code copied or new dependency.

## 2026-12-30 validation pass
Existing draft-07/JSON Schema and pinned Ajv references inform array uniqueness and supported-keyword behavior. Added uniqueItems with deep structural equality (including object key order independence), typed declaration checks and duplicate item paths. Data containing numbers outside finite JavaScript range is rejected even for permissive schemas. Bound arbitrary document nesting before canonical traversal. Existing lightweight subset retained; no dependency or upstream code adopted. New deterministic and browser regressions.
