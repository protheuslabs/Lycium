---
tool: argument-mapper
name: "Argument Mapper"
classification: utility
subject: "Study & Teaching"
route: /utilities/argument-mapper
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Argument Mapper

## Purpose and users

Organize a thesis and typed supporting or opposing points.

## External references

- [Argdown](https://argdown.org/guide/elements-of-an-argument-map.html) (technical reference only; first-party page reviewed 2026-12-27, not executed). Argument maps distinguish claims, arguments and relations; consider explicitly typed support and attack links and a portable text format. No code or license evaluated.

- [Kialo Edu editing](https://support.kialo-edu.com/en/hc/editing-a-claim/)
- [DebateGraph](https://debategraph.org/visualizations)

[Kialo Edu editing](https://support.kialo-edu.com/en/hc/editing-a-claim/) (competitive workflow, revise existing claim); [DebateGraph](https://debategraph.org/visualizations) (competitive, typed relationships and tree graph).

Reviewed December 27 via first-party documentation, not live comparative account workflows. Reference coverage remains provisional for advanced tools.

## Open-Source Implementations

[Argdown README](https://github.com/argdown/argdown/blob/0dee4c11fda328c9ea085f2dd6d8b5c63a25d2ab/README.md), [MIT](https://github.com/argdown/argdown/blob/0dee4c11fda328c9ea085f2dd6d8b5c63a25d2ab/LICENSE). Syntax-to-map pipeline is reference only; current flat local records do not need parser or graph integration for editing. No code or dependencies reused. Dependency licenses not evaluated because no adoption or code reuse. No new licensing obligation.

## 2026-12-27 reference-guided pass

Edit points and their kind in place; retain intentionally blank thesis after reload and use collision-resistant IDs. Existing local state formats retained, no external service. Scope: functionality, usability, reliability and privacy. Targeted workflow coverage in `e2e/dec27-root.spec.ts`; exact release verification pending. No maturity promotion.

## Remaining gaps

Explicit parent relationships, graph visualization and citation evidence remain gaps.

## 2026-12-30 workflow pass

- Existing argument mapping references informed focused review by point type (support, objection, rebuttal), with counts and clear empty state. Filter affects presentation only; full export remains unchanged.
- Individual point removal can be undone within the current session, restoring its identity and prior list position without discarding later edits. Existing local map storage and export reused; no upstream implementation or new dependency.
- Synthetic filter/remove/undo/reload workflow added in `dec30-studios.spec.ts`; integrated verification pending. Nested argument relations and multi-level map remain separate gaps; no maturity change.
