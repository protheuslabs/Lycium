---
tool: sql-scratchpad
name: "SQL on CSV and JSON Scratchpad"
classification: utility
subject: "Data & Analysis"
route: /utilities/sql-scratchpad
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# SQL on CSV and JSON Scratchpad

## Purpose and users

Lets data-science, CS, and business students run analytical SQL (`SELECT`, `GROUP BY`, `JOIN`) over local CSV, JSON, and Parquet files in-browser via lazy-loaded `@duckdb/duckdb-wasm`.

## External references

- [DuckDB-WASM Documentation](https://duckdb.org/docs/api/wasm/overview) — Browser-local analytical SQL runtime and jsDelivr bundle loading.

## Verified baseline

- Implemented lazy singleton client in `apps/lycium-web/src/runtime/duckdbClient.ts` and table/CSV helpers in `sqlScratchpadModel.ts`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/sqlScratchpadModel.test.ts`

## Next review

Verify live DuckDB-WASM query execution and static export compatibility on `/Lycium`.
