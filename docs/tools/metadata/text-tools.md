---
tool: text-tools
name: "Text Case, Sort & Deduplicator"
classification: utility
subject: "General"
route: /utilities/text-tools
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Text Tools

## 2026-12-16 scoped refinement

- Added downloadable transformed text and cleared stale output when inputs change.
- Placed input and output in a responsive comparison layout.
- TypeScript and targeted ESLint checked. Browser layout remains unverified.

## 2026-12-21 scoped reliability pass

Sorting or reversing newline-terminated input previously moved the terminator to a blank starting line. Reordering now keeps it at the end while preserving intentional blank records. Case-insensitive sorting still distinguishes accents.

[GNU Coreutils, tac and sort](https://gnu.org/software/coreutils/manual/coreutils.pdf) is a workflow reference for newline-delimited records and sorting. [ECMA-402, Collator](https://tc39.es/ecma402/#collator-objects) is the technical reference for locale collation and accent sensitivity. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.

## 2026-12-25 scoped workflow pass

Added title case, sentence case, descending natural sort, line numbering, cryptographic line shuffle, and local persistence of the input and case-insensitive option. Existing transform model retained; no new dependency. Unit tests cover the new transforms. Browser verification is recorded with the change.
