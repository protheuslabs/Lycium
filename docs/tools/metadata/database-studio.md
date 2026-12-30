---
tool: database-studio
name: "Database Studio"
classification: utility
subject: "Data & Analysis"
route: /utilities/database-studio
priority: expanded
review_status: reviewed
last_substantive_review: 2026-12-27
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

- [DB Browser for SQLite](https://sqlitebrowser.org/index.html) (competitive; first-party page reviewed 2026-12-27, not executed). Spreadsheet-like table browsing and SQL queries; benchmark clear separation of editable records and SQL result views. Different database backend; no source reuse.
- [TablePlus](https://tableplus.com/docs/query-editor/working-with-query-results) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Dedicated query result workflow; compare readable, selectable query result grids and copy/export semantics.
- [dbdiagram.io](https://dbdiagram.io/) (workflow; first-party page reviewed 2026-12-27, not executed). Schema definition and ER diagrams; benchmark table relationship presentation and schema documentation export.

- [PGlite](https://github.com/electric-sql/pglite) (Apache-2.0), [filesystem guidance](https://pglite.dev/docs/filesystems), and [worker guidance](https://pglite.dev/docs/multi-tab-worker) — actual PostgreSQL WASM runtime with browser IndexedDB persistence and worker isolation.
- [DBeaver Data Editor](https://dbeaver.com/docs/dbeaver/Data-Editor/) and [SQL Editor](https://dbeaver.com/docs/dbeaver/SQL-Editor/) — reference for table explorer, query tabs, and result-grid workflows.
- [React Flow](https://reactflow.dev/) — existing Lycium dependency reused for ERD display.

- [pgAdmin Query Tool](https://www.pgadmin.org/docs/pgadmin4/9.19/query_tool.html) — direct PostgreSQL competitive/workflow reference (also recorded in Dec 27 history): query context, separate result tabs, explain and history affordances. Compare context provenance and clear read-only versus table-editable states without claiming full pgAdmin parity.
- [DataGrip query results](https://www.jetbrains.com/help/datagrip/viewing-query-results.html) — competitive workflow for database developers: editability depends on uniquely identifying rows and query shape; benchmark clear mutation boundary and visible context for joins, views and ambiguous rows.
- [Beekeeper Studio data export](https://docs.beekeeperstudio.io/user_guide/data-export/) — competitive workflow: separates exporting currently retrieved results from full results; benchmark unambiguous row-limit/export semantics and non-blocking progress without copying desktop-only file streaming.
- [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/18/sql-explain.html) — technical standard/runtime behavior reference: plain plan inspection differs from ANALYZE which actually executes the statement; benchmark honest query-plan actions and explicit mutation semantics.

### Ranked product benchmarks — 2026-12-28

First-party documentation and source reviewed, not executed interactively. No change to quality ratings or historical verification. Browser-local database learning/prototyping remains the declared scope; remote credentials, server management and team synchronization are out of scope.

| Priority and workflow | Lycium source anchor | Acceptance evidence for next pass |
| --- | --- | --- |
| P0/P1: Exact result provenance and safe row editing | DatabaseStudioUtility.tsx derives row editing from tableRef and result columns; session.execute is async; Dec 27 clears tableRef when query text changes. | pgAdmin/DataGrip: create two tables with identical columns, run delayed query then switch/close tab or project before completion; late result must not enter new context or enable CRUD. Check joins, views, no-key tables remain read-only; genuine explorer table with composite key edits only intended row. Extend dec27-studios.spec.ts, database-studio.spec.ts and databaseStudioModel.test.ts. |
| P1: Row limits and export semantics | pgliteDatabaseClient.ts and DatabaseStudioResults.tsx enforce bounded result presentation. | Beekeeper/TablePlus: SELECT over 500 rows yields visible truncation with accurate counts; any export explicitly means retrieved rows, not entire table. Check empty result, duplicate headers, NULL vs empty string, comma/newline/quotes, and no accidental rerun of write statements. Add pgliteDatabaseClient.integration.test.ts and browser fixtures. |
| P2: Understand real query behavior | Shared CodeMirror SQL editor and PGlite engine already execute genuine SQL. | PostgreSQL/pgAdmin: test plain EXPLAIN for representative join, render plan or raw structured output with engine errors visible; do not implicitly execute EXPLAIN ANALYZE. For any explicit analyze action warn that statements execute; verify unchanged table data for plain explain. Current direct SQL path is available, dedicated visualization only after learner workflow evidence. |
| P2: Recover persistent projects | databaseProjectRepository.ts and pgliteDatabaseClient.ts manage persistent IndexedDB projects and compressed backups. | Restore backup into distinct project, verify schema and key-protected data, preserve original on malformed import/quota failure, reopen after reload. Report actual tests and mobile focus checks; no cross-device sync claim. |

Reuse existing browser relational SQL engine and shared SQL editor catalog entries (5a/5c in docs/shared-primitives.md), retain genuine PGlite execution and existing React Flow ERD display. Composite foreign-key visual DDL is already supported (Dec 17 history); reassess only further schema-designer limitations.

## Open-Source Implementations

- **PGlite — adopted dependency:** existing pinned `@electric-sql/pglite@0.6.3` in apps/lycium-web/package.json and pnpm lockfile; Apache-2.0 repository identified above. Preserve runtime contract and existing IndexedDB/worker implementation. Full transitive PostgreSQL/WASM asset rights and current maintenance/security audit not reviewed in this metadata pass; recheck those when changing the pinned engine.
- **pgAdmin 4 — reference-only candidate:** [repository](https://github.com/pgadmin-org/pgadmin4), reviewed tag REL-9_19 / commit `062099ae5b927fc2bb6f1c1f198712e1f8bd04e6`. [Pinned PostgreSQL license](https://github.com/pgadmin-org/pgadmin4/blob/062099ae5b927fc2bb6f1c1f198712e1f8bd04e6/LICENSE) permits commercial use/modification/distribution with copyright and accompanying notice/disclaimer retained. `web/package.json` declares PostgreSQL license but dependency rights remain unverified. Candidate modules: `web/pgadmin/tools/sqleditor/static/js/components/QueryToolComponent.jsx`, `sections/ResultSet.jsx`, `sections/QueryHistory.jsx` (sections relative to components); tests in `web/pgadmin/tools/sqleditor/tests/test_editor_history.py`, `test_download_csv_query_tool.py` and `test_explain_plan.py`. Compare query-to-result provenance, bounded history and explicit export behavior. Whole-app fork is inappropriate: pgAdmin assumes a Python/server-connected management platform and Lycium uses local WASM. Browser UI similarities don't prove source compatibility. No copying or direct integration in this pass; before any selective reuse review exact license/third-party notices, security, dependencies, compatibility and upstream sync. Preserve the existing adopted runtime rather than replacing it.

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

### Dec 27, 2026 — safe query context
- Source audit showed ordinary SQL edited in an explorer-generated table tab could retain the old table identity and incorrectly expose edit/delete operations when another table returned identically named columns. Editing switches the tab to ordinary read-only result presentation; opening an object in the explorer remains the path to genuine table operations.
- Closing the active tab now clears prior result/error/row dialog; selecting another tab clears stale errors and restores its own filter fields. This prevents state bleed across queries and preserves the existing local PGlite database data and persisted query schema.
- Existing references: DBeaver editor, PGlite, React Flow above. Additional workflow comparisons reviewed today: [pgAdmin Query Tool](https://www.pgadmin.org/docs/pgadmin4/9.19/query_tool.html) (competitive/workflow, separate tabs and result sets) and [DB Browser for SQLite](https://sqlitebrowser.org/) (competitive workflow, browse/edit data distinct from SQL query facility). No upstream code used or dependency changes; pinned PGlite engine retained.
- Targeted real database workflow in `dec27-studios.spec.ts` opens source and targets another table with same column layout, checks editing is unavailable for ordinary SQL, closes tab and checks stale rows disappear. Integrated verification pending. Next: result provenance across asynchronous runs; no maturity or score promotion.

## 2026-12-30 reference-guided improvement

- Existing DBeaver/pgAdmin query workspace references: query generations invalidate when editing or switching SQL tabs/projects, so superseded async execution cannot expose stale result rows, busy states or errors. Table-edit actions are gated by explicit table-query provenance rather than column names alone.
- SQL editor mounts per query-tab identity, preventing undo of one document from bringing another document's SQL into the active tab. Existing CodeMirror and PGlite pinned dependencies reused; no upstream code or new dependencies. History is deliberately reset on switch, not stored per tab.
- Added actual PostgreSQL tab-switch/undo standalone browser regression in `dec30-studios.spec.ts`; integrated verification pending. No new database engine, data deletion, score or maturity claim.

- Hosted regression evidence added 2026-12-30: a fast editor change after a completed CREATE TABLE could discard the project-wide schema refresh while SQL results correctly became stale. Separate project-bound schema request generations from tab/query result invalidation; preserve current-project metadata without leaking another database’s delayed results. Existing relational acceptance and a tab-switch DDL regression cover the repair; no additional improvement count.
