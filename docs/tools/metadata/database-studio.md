---
tool: database-studio
name: "Database Studio"
classification: utility
subject: "Data & Analysis"
route: /utilities/database-studio
priority: expanded
review_status: reviewed
last_substantive_review: 2026-12-12
---

# Database Studio

## Purpose and users

Build and inspect browser-local relational databases using actual PostgreSQL through PGlite. Intended for database learning, prototyping, and local data exploration without exposing Lycium server credentials or connecting to a production database.

## Current capabilities

- Independent named projects backed by one persistent IndexedDB directory per project.
- Actual PostgreSQL SQL, query tabs, keyboard execution, schema completions, and engine error messages.
- Live schema/table/view/column and primary/foreign-key introspection.
- Primary-key-safe visual row insertion, editing, and deletion.
- Multi-table PostgreSQL schema designer with DDL preview and transactional application.
- Live ER diagram using actual foreign-key metadata.
- Compressed database backup and restore into a new local project.
- SQL Scratchpad shares the database runtime contract and editor while retaining DuckDB-WASM for analytical CSV/JSON/Parquet work.

## Implementation references

- [`docs/architecture/database-runtime.md`](../../architecture/database-runtime.md)
- [`apps/lycium-web/src/runtime/pgliteDatabaseClient.ts`](../../../apps/lycium-web/src/runtime/pgliteDatabaseClient.ts)
- [`apps/lycium-web/src/runtime/databaseProjectRepository.ts`](../../../apps/lycium-web/src/runtime/databaseProjectRepository.ts)
- [`apps/lycium-web/src/components/Utilities/DatabaseStudioUtility.tsx`](../../../apps/lycium-web/src/components/Utilities/DatabaseStudioUtility.tsx)
- [`apps/lycium-web/src/components/Utilities/DatabaseSchemaDesigner.tsx`](../../../apps/lycium-web/src/components/Utilities/DatabaseSchemaDesigner.tsx)
- [`apps/lycium-web/e2e/database-studio.spec.ts`](../../../apps/lycium-web/e2e/database-studio.spec.ts)

## External references

- [PGlite](https://github.com/electric-sql/pglite) (Apache-2.0), [filesystem guidance](https://pglite.dev/docs/filesystems), and [worker guidance](https://pglite.dev/docs/multi-tab-worker) — actual PostgreSQL WASM runtime with browser IndexedDB persistence and worker isolation.
- [DBeaver Data Editor](https://dbeaver.com/docs/dbeaver/Data-Editor/) and [SQL Editor](https://dbeaver.com/docs/dbeaver/SQL-Editor/) — reference for table explorer, query tabs, and result-grid workflows.
- [React Flow](https://reactflow.dev/) — existing Lycium dependency reused for ERD display.

## Known limitations

- Local browser-only databases; no remote database connectivity or cloud sync.
- Browser site-data clearing can remove a project; export a `.tar.gz` backup to retain it.
- Visual editing requires a primary key and does not support editing key columns.
- Designer supports a focused set of column types and one-column foreign keys; composite keys are supported by direct SQL, not yet by the visual schema designer.
- Result grids cap simple `SELECT` transfer to the display limit plus one sentinel row. Other query forms should include an explicit `LIMIT` when result size matters.
- Large database performance and IndexedDB quota behavior vary by browser and have not been benchmarked on large real-world datasets.

## Verification status

- PGlite relational integration and schema-designer model tests: 15 passed.
- Production static export completed; the Database Studio route and PGlite WASM/data assets are present under the `/Lycium` asset base path.
- Chromium browser E2E against the built static export: SQL joins and constraints, table filtering and CRUD, local persistence, backup/restore, schema designer, ERD, and DuckDB CSV analysis passed.
- A 390px mobile browser regression test passed: the SQL editor remains full width while the explorer opens as an overlay drawer.
- TypeScript, changed-file ESLint, import-boundary and data-boundary checks passed.


## 2026-12-17 portfolio consolidation

Visual schema generation now validates and emits complete composite foreign keys. Existing schema alterations remain SQL-driven.
