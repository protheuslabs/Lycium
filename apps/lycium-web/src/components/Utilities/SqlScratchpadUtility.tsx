"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Database, Download, LoaderCircle, Play, Table2, Upload } from "lucide-react";
import { openDuckDbProject, registerDuckDbProjectFile } from "../../runtime/duckdbClient";
import type { DatabaseResultSet, DatabaseRuntimeSession, DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import { buildTableLoadSql, rowsToCsv, nextSqlTableName } from "./sqlScratchpadModel";
import { buildSqlCompletionSchema, buildTableSelectSql } from "./databaseStudioModel";
import "./studentUtilities.css";
import "./sqlScratchpadRefinements.css";

const SqlEditor = dynamic(
  () => import("./DatabaseStudioSqlEditor").then((module) => module.DatabaseStudioSqlEditor),
  { ssr: false, loading: () => <div className="utility-ide-editor-wrap">Loading SQL editor…</div> },
);

const EMPTY_SCHEMA: DatabaseSchemaSnapshot = { schemas: [], tables: [] };
const INITIAL_SQL = "SELECT 1 AS ready;";

function downloadCsv(result: DatabaseResultSet): void {
  const csv = rowsToCsv(result.columns.map((column) => column.name), result.rows);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "query-result.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SqlScratchpadUtility() {
  const [projectId, setProjectId] = useState("");
  const [session, setSession] = useState<DatabaseRuntimeSession | null>(null);
  const [schema, setSchema] = useState(EMPTY_SCHEMA);
  const [sql, setSql] = useState(INITIAL_SQL);
  const [result, setResult] = useState<DatabaseResultSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Starting DuckDB-WASM…");
  const [history, setHistory] = useState<string[]>([]);
  const [executedSql, setExecutedSql] = useState("");
  const completionSchema = useMemo(() => buildSqlCompletionSchema(schema), [schema]);

  useEffect(() => {
    const storageKey = "lycium-sql-scratchpad-session-v1";
    const existing = sessionStorage.getItem(storageKey);
    const id = existing || `scratchpad-${crypto.randomUUID()}`;
    if (!existing) sessionStorage.setItem(storageKey, id);
    setProjectId(id);
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    void openDuckDbProject(projectId).then(async (databaseSession) => {
      const snapshot = await databaseSession.inspectSchema();
      if (cancelled) return;
      setSession(databaseSession);
      setSchema(snapshot);
      setStatus("DuckDB-WASM is ready. Imported data stays in this tab session.");
    }).catch((reason: unknown) => {
      if (!cancelled) {
        setError(reason instanceof Error ? reason.message : "DuckDB-WASM could not start.");
        setStatus("The analytical database could not be opened.");
      }
    }).finally(() => {
      if (!cancelled) setOpening(false);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const runQuery = useCallback(async (query = sql) => {
    if (!session || busy || !query.trim()) return;
    setBusy(true);
    setError("");
    setResult(null);
    setExecutedSql(query);
    setHistory((current) => [query, ...current.filter((item) => item !== query)].slice(0, 20));
    setStatus("Running query…");
    try {
      const execution = await session.execute(query, { maxRows: 500 });
      const lastResult = execution.results.at(-1) ?? null;
      setResult(lastResult);
      setStatus(`${lastResult?.totalRows ?? 0} row(s) returned in ${execution.durationMs} ms.`);
      setSchema(await session.inspectSchema());
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : "The DuckDB query failed.");
      setStatus("Query failed. The error came from DuckDB-WASM.");
    } finally {
      setBusy(false);
    }
  }, [busy, session, sql]);

  const importFile = async (file: File | undefined) => {
    if (!file || !session) return;
    setBusy(true);
    setError("");
    setResult(null);
    setExecutedSql("");
    setStatus("Importing dataset…");
    try {
      const tableName = nextSqlTableName(file.name, schema.tables.map(table => table.name));
      const registeredName = await registerDuckDbProjectFile(projectId, file.name, new Uint8Array(await file.arrayBuffer()));
      await session.execute(buildTableLoadSql(registeredName, tableName));
      const snapshot = await session.inspectSchema();
      setSchema(snapshot);
      setSql(buildTableSelectSql(snapshot.tables.find((table) => table.name === tableName)?.schema ?? "main", tableName));
      const readQuery = buildTableSelectSql(snapshot.tables.find((table) => table.name === tableName)?.schema ?? "main", tableName);
      const readBack = await session.execute(readQuery, { maxRows: 500 });
      setResult(readBack.results.at(-1) ?? null);
      setExecutedSql(readQuery);
      setStatus(`Imported ${file.name} as ${tableName}; DuckDB inferred and stored the table schema.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The dataset could not be imported.");
      setStatus("Dataset import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="utility-sql-ide">
      <div className="utility-ide-topbar">
        <span className="utility-ide-brand"><Database size={15}/><strong>SQL Scratchpad</strong><small>DuckDB-WASM · analytical SQL</small></span>
        <label className="utility-chip" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: session ? "pointer" : "not-allowed" }}>
          <Upload size={13}/> Import CSV, JSON or Parquet
          <input type="file" accept=".csv,.json,.parquet" hidden disabled={!session || busy} onChange={(event) => { void importFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
        </label>
      </div>

      <div className="utility-ide-body">
        <aside className="utility-ide-explorer" aria-label="DuckDB database explorer">
          <div className="utility-ide-section-label">SESSION TABLES · {schema.tables.length}</div>
          {opening && <p role="status"><LoaderCircle size={13}/> Opening DuckDB…</p>}
          {!opening && schema.tables.length === 0 && <p className="utility-ide-explorer-empty">Import a dataset to inspect its inferred columns and query it.</p>}
          {schema.tables.map((table) => <div key={`${table.schema}.${table.name}`} className="utility-ide-table-group">
            <button type="button" className="utility-ide-table-btn" disabled={busy} onClick={() => { const query = buildTableSelectSql(table.schema, table.name); setSql(query); void runQuery(query); }}>
              <Table2 size={13}/><span>{table.name}</span>
            </button>
            <ul className="utility-ide-columns">{table.columns.map((column) => <li key={column.name}><span>{column.name}</span><small>{column.dataType}</small></li>)}</ul>
          </div>)}
        </aside>

        <div className="utility-ide-main">
          <div className="utility-ide-tabbar">
            <span>&lt;/&gt; Query.sql</span>
            <select className="sql-scratchpad-history" aria-label="Recent queries" value="" disabled={!history.length || busy} onChange={(event) => { if (event.target.value) setSql(event.target.value); }}>
              <option value="">Recent queries</option>
              {history.map((query) => <option key={query} value={query}>{query.replace(/\s+/g, " ").slice(0, 80)}</option>)}
            </select>
            <button type="button" className="utility-primary-button" disabled={!session || busy} onClick={() => void runQuery()}>
              {busy ? <LoaderCircle size={13} className="is-spinning"/> : <Play size={13}/>} {busy ? "Running…" : "Run query"}
            </button>
          </div>
          <div className="utility-ide-editor-wrap utility-ide-codemirror">
            <SqlEditor value={sql} schema={completionSchema} dialect="duckdb" onChange={setSql} onRun={runQuery}/>
          </div>
          <div className="utility-ide-results">
            <div className="utility-ide-results-bar">
              <span>Results</span>
              <div className="utility-row-actions">
                <small>{result ? `${result.truncated && !result.totalRowsExact ? "500+" : result.totalRows} rows${result.truncated ? " · bounded preview" : ""}` : status}</small>
                {result && result.columns.length > 0 && <button type="button" className="utility-chip" onClick={() => downloadCsv(result)} title="Export visible results as CSV"><Download size={12}/> {result.truncated ? "Export preview CSV" : "Export CSV"}</button>}
              </div>
            </div>
            {error && <p className="utility-sql-error" role="alert"><AlertCircle size={14}/>{error}</p>}
            {!result && !error && <p className="utility-sql-empty">{opening ? "Starting the local analytics engine…" : "Run a query or import a dataset to see results."}</p>}
            {result?.truncated && <p role="status">Only the {result.rows.length} displayed rows will be exported. Refine the query for a complete result.</p>}
            {result && result.columns.length > 0 && <div className="utility-table-wrap" style={{ margin: 0, border: 0, borderRadius: 0 }}>
              <table>
                <thead><tr><th>#</th>{result.columns.map((column) => <th key={column.name}>{column.name}<small>{column.type}</small></th>)}</tr></thead>
                <tbody>{result.rows.map((row, index) => <tr key={index}><td style={{ opacity: .6 }}>{index + 1}</td>{result.columns.map((column) => <td key={column.name}>{row[column.name] === null ? <em>NULL</em> : String(row[column.name] ?? "")}</td>)}</tr>)}</tbody>
              </table>
            </div>}
            {result && result.columns.length === 0 && <p className="utility-sql-empty"><Check size={14}/>{result.command} completed{result.affectedRows ? ` · ${result.affectedRows} row(s) affected` : ""}.</p>}
            {executedSql && <details className="sql-scratchpad-executed"><summary>Executed SQL</summary><pre>{executedSql}</pre></details>}
          </div>
        </div>
      </div>
    </div>
  );
}
