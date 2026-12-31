---
tool: sql-scratchpad
name: "SQL on CSV and JSON Scratchpad"
classification: utility
subject: "Data & Analysis"
route: /utilities/sql-scratchpad
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-12
---

# SQL on CSV and JSON Scratchpad

## Purpose and users

Lets data-science, CS, and business students run analytical SQL (`SELECT`, `GROUP BY`, `JOIN`) over local CSV, JSON, and Parquet files in-browser via lazy-loaded `@duckdb/duckdb-wasm`.

## External references

- [SQL Workbench](https://www.sql-workbench.com/) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Browser DuckDB queries against CSV/JSON, schema browser and export; benchmark discoverable columns and explicit result formats.
- [AnalyticsLane SQL CSV](https://www.analyticslane.com/lab/en/sql-csv) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Local files, sample data, suggested queries and export; give newcomers starter queries using actual table names.

- [DuckDB-WASM Documentation](https://duckdb.org/docs/api/wasm/overview) — Browser-local analytical SQL runtime and jsDelivr bundle loading.

## Current implementation

- Uses `openDuckDbProject()` from `apps/lycium-web/src/runtime/duckdbClient.ts` and the shared `DatabaseRuntimeSession` contract.
- Imports CSV, JSON, and Parquet directly into DuckDB-WASM; schema/table/column metadata is read from DuckDB `information_schema` rather than a hardcoded sample schema.
- Uses the shared CodeMirror SQL editor with SQL syntax highlighting and schema-aware completions, plus CSV result export.
- DuckDB-WASM database objects are scoped to a tab-specific schema. This is project separation within a local analytical session, not a security sandbox or persistent database.
- The example student records were removed; new Scratchpad sessions open with `SELECT 1 AS ready;`.

## References

- [DuckDB-WASM Documentation](https://duckdb.org/docs/clients/wasm/overview) — browser-local analytical SQL and lazy public CDN bundle selection.
- [DuckDB Information Schema](https://duckdb.org/docs/sql/information_schema) — schema introspection.
- Shared runtime notes: [`docs/architecture/database-runtime.md`](../../architecture/database-runtime.md).

## Verification status

- Targeted Chromium browser test against the built static export: CSV import and grouped query results passed.
- DuckDB worker/WASM and query execution loaded successfully under the `/Lycium` base path. First startup uses DuckDB's existing public CDN bundle selection.

## 2026-12-16 scoped refinement

- Clear stale results when a query or import begins or fails. Keep a bounded, in-memory history of the last 20 attempted queries for editing and rerunning, and show the SQL associated with the current result.
- Stack the explorer above the editor in narrow containers so the query surface remains usable in compact layouts.
- TypeScript and targeted ESLint passed. The local workspace layout was inspected; no new automated tests were run. DuckDB startup remains dependent on its existing WASM delivery path.

## 2026-12-31 scoped refinement

- SQL Workbench/AnalyticsLane workflow benchmarks informed loss-prevention and explicit exports: duplicate imported filenames receive distinct table names rather than silently replacing prior tables, reserved identifiers are quoted, and bounded result export is visibly labelled as preview and describes its actual row count.
- Retain existing DuckDB-WASM runtime and CodeMirror boundary (technical references above); no new upstream source or dependencies adopted. Imports remain browser-local and exports remain bounded rather than a full-table extraction.
- Focused model tests passed for collision allocation and SQL identifier escaping; DuckDB import/query browser scenario uses the genuine locked DuckDB worker and WASM as a deterministic CDN transport fixture; independent direct-CDN production verification remains necessary. No maturity or parity promotion.
