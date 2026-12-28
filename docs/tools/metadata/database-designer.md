---
tool: database-designer
name: "Database Designer"
classification: utility
subject: "General"
route: /utilities/database-designer
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
last_substantive_review: 2026-12-28
---

# Database Designer

## Purpose and scope

Design relational tables and columns and export CREATE TABLE SQL. Source inspection: `DatabaseDesignerUtility.tsx`. Single-table and column SQL authoring source; multi-table modeling, dialect correctness and roundtrip import require assessment; consider overlap with Database Studio.

## External references

- [dbdiagram.io](https://docs.dbdiagram.io/basic-editing-experience/) — Competitive/workflow; DBML editing, relationship navigation and SQL export; compare clear table/key editing and accurate dialect-aware DDL.
- [DB Designer](https://www.dbdesigner.net/features/) — Competitive; visual schema editing with defaults/keys, undo, import and SQL/image export; benchmark constraints and preview generated SQL.
- [DrawSQL](https://drawsql.app/templates) — Workflow; editable schema templates with SQL export; compare small starter schema examples and portable SQL output without requiring cloud storage.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.


## 2026-12-28 focused workflow repairs

Existing dbdiagram.io/DB Designer workflow references support explicit DDL constraints and editable columns. The previous composer only added columns, silently accepted collisions and interpolated unsafe identifiers, and represented multiple primary keys as separate inline constraints. Added editable names/types/key/nullability and removal; PostgreSQL quoted identifiers, unique-name gating and a single composite key clause. Still single-table, no database connection; independent execution on PostgreSQL pending.

Reused adequate dated references from this record and existing local model/UI primitives; bounded repairs only, no external source or dependency adoption. No maturity/score change. Targeted regression cases in `dec28-studios.spec.ts` and model checks in `dec28-studios.test.ts`; production verification pending the combined release.
