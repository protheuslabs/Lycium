"use client";

import { useState } from "react";
import { Download, Play, Upload } from "lucide-react";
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
      setTables(curr => (curr.includes(tableName) ? curr : [...curr, tableName]));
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

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <Upload size={15} /> Load CSV / JSON / Parquet
          <input type="file" accept=".csv,.json,.parquet" hidden onChange={e => void handleFileUpload(e.target.files?.[0])} />
        </label>
        <span style={{ fontSize: ".76rem", color: "var(--lycium-color-text-muted)" }}>Tables: {tables.join(", ")}</span>
      </div>

      <label className="utility-chem-field">
        <span>SQL Query (DuckDB-WASM · local)</span>
        <textarea aria-label="SQL query" rows={4} value={sql} onChange={e => setSql(e.target.value)} style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }} />
      </label>

      <div className="utility-row-actions">
        <button type="button" className="utility-primary-button" style={{ flex: 1 }} disabled={busy} onClick={() => void executeQuery()}>
          <Play size={14} /> {busy ? "Running…" : "Run SQL"}
        </button>
        {result && (
          <button type="button" className="utility-chem-action" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </button>
        )}
      </div>

      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}

      {result && result.columns.length > 0 && (
        <div className="utility-table-scroll" style={{ maxHeight: 280 }}>
          <table className="utility-table-compact">
            <thead>
              <tr>{result.columns.map(c => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {result.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {result.columns.map(col => <td key={col}>{row[col] === null || row[col] === undefined ? "NULL" : String(row[col])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
