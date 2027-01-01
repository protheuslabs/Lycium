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

## External references

- [Text Mechanic](https://textmechanic.com/text-tools/basic-text-tools/sort-text-lines/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Sort direction and delimiter/column inputs are explicit; evaluate visible sort options and deterministic line-order behavior.
- [TextFixer](https://www.textfixer.com/tools/remove-duplicate-lines-online.php) — **competitive/interaction, reviewed 2026-12-27 via first-party documentation/public product page.** Input stays intact after deduplication and result can be recopied; benchmark reversible reruns and visible retention of line order.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2027-01-01 undo input replacement

- The existing TextFixer reference motivates preserving source text during deduplication. Transforms already retained their input until Replace input, but that explicit operation was immediately irreversible. Add a single local-memory undo that restores the previous input and resets stale transformed output; editing input clears the undo so unrelated edits cannot be overwritten. No clipboard or draft storage added.
- Existing transform model tests pass; standalone browser regression covers deduplicate, replace and exact input restoration. Next: evaluate reversible multistep transformation history if needed. No maturity promotion.
