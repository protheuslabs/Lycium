"use client";

import { useState } from "react";
import { Database, Download, Play, Table2, Upload } from "lucide-react";
import { registerDuckDbFile, runDuckDbQuery, type DuckDbQueryResult } from "../../runtime/duckdbClient";
import { buildTableLoadSql, rowsToCsv, sanitizeSqlTableName } from "./sqlScratchpadModel";
import "./studentUtilities.css";

const SAMPLE_CSV = `id,name,major,gpa,credits
1,Alex,Computer Science,3.82,64
2,Jordan,Biology,3.64,58
3,Sam,Computer Science,3.45,72
4,Mira,Economics,3.91,48
5,Devon,Biology,3.78,62`;

const DEFAULT_SQL = `SELECT major, COUNT(*) AS students, ROUND(AVG(gpa), 2) AS avg_gpa
FROM students
GROUP BY major
ORDER BY avg_gpa DESC;`;

const SAMPLE_SCHEMA = [
  { name: "id", type: "INT" },
  { name: "name", type: "VARCHAR" },
  { name: "major", type: "VARCHAR" },
  { name: "gpa", type: "FLOAT" },
  { name: "credits", type: "INT" },
];

export function SqlScratchpadUtility() {
  const [tables, setTables] = useState<string[]>(["students"]);
  const [sql, setSql] = useState(DEFAULT_SQL);
  const [result, setResult] = useState<DuckDbQueryResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("DuckDB-WASM loads lazily on first query.");

  const ensureSampleLoaded = async () => {
    if (tables.includes("students")) {
      await registerDuckDbFile("students.csv", new TextEncoder().encode(SAMPLE_CSV));
      await runDuckDbQuery(buildTableLoadSql("students.csv", "students"));
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const tableName = sanitizeSqlTableName(file.name);
      const bytes = new Uint8Array(await file.arrayBuffer());
      await registerDuckDbFile(file.name, bytes);
      await runDuckDbQuery(buildTableLoadSql(file.name, tableName));
      setTables((curr) => (curr.includes(tableName) ? curr : [...curr, tableName]));
      setSql(`SELECT * FROM ${tableName} LIMIT 50;`);
      setStatus(`Loaded ${file.name} as table "${tableName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dataset into DuckDB.");
    } finally {
      setBusy(false);
    }
  };

  const executeQuery = async () => {
    if (!sql.trim()) return;
    setBusy(true);
    setError("");
    try {
      await ensureSampleLoaded();
      const res = await runDuckDbQuery(sql);
      setResult(res);
      setStatus(`Returned ${res.rowCount} row(s) in ${res.elapsedMs} ms.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SQL query failed.");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!result) return;
    const blob = new Blob([rowsToCsv(result.columns, result.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "query-result.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const lineCount = Math.max(4, sql.split("\n").length);

  return (
    <div className="utility-sql-ide">
      <div className="utility-ide-topbar">
        <span className="utility-ide-brand">
          <Database size={15} /> <strong>SQL Scratchpad</strong>
        </span>
        <label className="utility-chip" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <Upload size={13} /> Import data
          <input type="file" accept=".csv,.json,.parquet" hidden onChange={(e) => void handleFileUpload(e.target.files?.[0])} />
        </label>
      </div>

      <div className="utility-ide-body">
        <aside className="utility-ide-explorer" aria-label="Database explorer">
          <div className="utility-ide-section-label">EXPLORER</div>
          {tables.map((tbl) => (
            <div key={tbl} className="utility-ide-table-group">
              <button
                type="button"
                className="utility-ide-table-btn"
                onClick={() => setSql(`SELECT * FROM ${tbl} LIMIT 50;`)}
              >
                <Table2 size={13} /> <span>{tbl}</span>
              </button>
              {tbl === "students" && (
                <ul className="utility-ide-columns">
                  {SAMPLE_SCHEMA.map((col) => (
                    <li key={col.name}>
                      <span>{col.name}</span>
                      <small>{col.type}</small>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </aside>

        <div className="utility-ide-main">
          <div className="utility-ide-tabbar">
            <span>&lt;/&gt; Query 1.sql</span>
            <button
              type="button"
              className="utility-primary-button"
              style={{ padding: "0.35rem 0.75rem", minHeight: "auto", fontSize: "0.78rem" }}
              disabled={busy}
              onClick={() => void executeQuery()}
            >
              <Play size={13} /> {busy ? "Running…" : "Run query"}
            </button>
          </div>

          <div className="utility-ide-editor-wrap">
            <div className="utility-ide-gutter" aria-hidden="true">
              {Array.from({ length: lineCount }, (_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
            <textarea
              aria-label="SQL query editor"
              className="utility-ide-textarea"
              rows={lineCount}
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void executeQuery();
                }
              }}
              spellCheck={false}
            />
          </div>

          <div className="utility-ide-results">
            <div className="utility-ide-results-bar">
              <span>Results</span>
              <div className="utility-row-actions">
                <small>{result ? `${result.rowCount} rows` : status}</small>
                {result && (
                  <button type="button" className="utility-chip" onClick={exportCsv} title="Export CSV">
                    <Download size={12} /> CSV
                  </button>
                )}
              </div>
            </div>

            {error && (
              <p role="alert" style={{ padding: "0.6rem 0.8rem", margin: 0, color: "#ef4444", fontSize: "0.82rem" }}>
                {error}
              </p>
            )}

            {result && (
              <div className="utility-table-wrap" style={{ margin: 0, border: 0, borderRadius: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      {result.columns.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td style={{ opacity: 0.6 }}>{idx + 1}</td>
                        {result.columns.map((col) => (
                          <td key={col}>{String(row[col] ?? "")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
