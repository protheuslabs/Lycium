# Lycium Browser Database Runtime

**Status:** First integrated V1 workflow. Local browser data only; no remote database credentials or network connection are used by Database Studio.

## Runtime choice

Database Studio uses PGlite as an actual PostgreSQL engine running in a Web Worker. Each project has a unique `idb://lycium-database-studio-<project-id>` data directory, so its schema and records persist independently in the browser. The database project list and saved SQL tabs use a separate IndexedDB store (`databaseProjectRepository.ts`). PGlite's worker supports the browser's single-writer model and reuses the worker for tabs referring to the same project ID.

SQL Scratchpad remains an analytical workspace on DuckDB-WASM. It now consumes the same `DatabaseRuntimeSession` contract and SQL editor, and each browser tab has a tab-scoped DuckDB schema. CSV, JSON, and Parquet imports use DuckDB's existing file registration and readers. Scratchpad data is session-local; Database Studio is the persistent relational database.

The shared contract lives in `apps/lycium-web/src/runtime/databaseRuntime.ts`. It currently covers engine capabilities, execution, results, and schema snapshots. PostgreSQL reports actual primary keys, foreign keys, and referenced columns from PostgreSQL catalogs. DuckDB reports the objects and columns it exposes through `information_schema`; its profile explicitly does not claim foreign-key support.

## User workflows currently supported

- Create isolated local PostgreSQL projects; metadata and query tabs are saved automatically.
- Run actual PostgreSQL SQL in a CodeMirror editor with PostgreSQL syntax, schema completions, selection execution, and engine errors.
- Inspect schemas, tables, views, columns, data types, nullability, and key relationships from the live database.
- Open a table, filter rows by a selected column with a bound, case-insensitive substring query, insert rows, edit non-key columns, and delete rows. Visual mutation is enabled only for base tables with a primary key; SQL remains available for read-only views and tables without a key.
- Build a multi-table schema in the visual designer, select primary keys and foreign-key targets, preview generated DDL, and apply it transactionally.
- View the current schema as an ER diagram using the existing `@xyflow/react` dependency.
- Download a compressed PGlite data-directory backup and restore it into a separate project.
- Import CSV/JSON/Parquet into the analytical Scratchpad, inspect its inferred schema, execute SQL, and export visible results as CSV.
- Simple single-statement `SELECT` results are wrapped with a `LIMIT` of one row beyond the display cap. The extra row marks the preview as truncated without transferring the full result set. Other query shapes remain subject to their engine behavior; users should add their own `LIMIT` where appropriate.

## Static deployment and persistence

The PGlite npm package is included in the client bundle and declared in Next.js `transpilePackages`. The worker is created with a module-relative URL, not a root-relative path, so Next's worker asset URL is used under the `/Lycium` base path. The PGlite build is bundled by the package; it does not require cross-origin isolation headers or a server-side engine. DuckDB-WASM retains its prior JSDelivr bundle selection and therefore still requires access to that public CDN at first startup.

PGlite records and backups remain on the user's device. Clearing site storage can remove a project; the downloadable `.tar.gz` backup is the recovery path. A restored database is created with a new project identity. Browser storage quotas, engine memory limits, and browser support apply.

## Deliberate boundaries and current limitations

- No remote connections, Supabase credentials, server-side database administration, shared collaboration, or user-account synchronization.
- No automatic schema migration system, database rename/delete UI, or cloud sync.
- Visual row editing requires a primary key, does not edit key columns, and is not a substitute for editing complex data types. Use SQL for advanced operations.
- The schema designer supports a focused PostgreSQL column type set and simple single-column foreign keys. It does not model indexes, check constraints, composite foreign keys, triggers, or migrations. DDL is shown before it runs.
- `Database Studio` output and editor use browser memory in addition to IndexedDB; very large databases remain constrained by browser storage and memory.
- The analytical Scratchpad is intentionally temporary and is not a persistent DuckDB database file. It uses an isolated schema per tab, not a security sandbox; user SQL can reference other known schemas in the same in-memory engine.
- SQL multi-statement scripts execute through the database engine. A failing script reports the actual engine error; schema designer application wraps DDL in a transaction and attempts rollback on failure.

## Reuse and licensing review

- [PGlite repository and license](https://github.com/electric-sql/pglite) — Apache-2.0 browser/Node PostgreSQL WASM implementation. Current pinned package: `@electric-sql/pglite@0.6.3`.
- [PGlite filesystem documentation](https://pglite.dev/docs/filesystems) — IndexedDB VFS works in modern browsers; the runtime uses it for browser persistence.
- [PGlite multi-tab worker documentation](https://pglite.dev/docs/multi-tab-worker) — worker and browser-lock behavior used to avoid running multiple leaders for the same persistent project.
- [PGlite bundler documentation](https://pglite.dev/docs/bundler-support) — Next.js must transpile the package for bundling.
- [DuckDB-WASM documentation](https://duckdb.org/docs/clients/wasm/overview) and [information schema](https://duckdb.org/docs/sql/information_schema) — analytical SQL and schema discovery used by Scratchpad.
- [CodeMirror SQL package](https://www.npmjs.com/package/@codemirror/lang-sql) — MIT syntax and completion package; it was selected because CodeMirror 6 is already part of Lycium.
- [DBeaver data editor](https://dbeaver.com/docs/dbeaver/Data-Editor/) and [SQL editor](https://dbeaver.com/docs/dbeaver/SQL-Editor/) — interaction references for database explorer, query tabs, and result grid; Lycium implements only the scope described above.
- [React Flow](https://reactflow.dev/) — existing project dependency reused for the relationship diagram.

## Source map

- `apps/lycium-web/src/runtime/databaseRuntime.ts`
- `apps/lycium-web/src/runtime/databaseProjectRepository.ts`
- `apps/lycium-web/src/runtime/pgliteDatabase.worker.ts`
- `apps/lycium-web/src/runtime/pgliteDatabaseClient.ts`
- `apps/lycium-web/src/runtime/duckdbClient.ts`
- `apps/lycium-web/src/components/Utilities/DatabaseStudioUtility.tsx`
- `apps/lycium-web/src/components/Utilities/DatabaseStudioSqlEditor.tsx`
- `apps/lycium-web/src/components/Utilities/DatabaseSchemaDesigner.tsx`
- `apps/lycium-web/src/components/Utilities/DatabaseSchemaDiagram.tsx`
- `apps/lycium-web/src/components/Utilities/SqlScratchpadUtility.tsx`
- `apps/lycium-web/e2e/database-studio.spec.ts`
