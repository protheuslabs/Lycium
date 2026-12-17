"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { parseCsv, writeCsv } from "./csvJsonModel";
import "./studentUtilities.css";

export function CsvJsonUtility() {
  const [csv, setCsv] = useState("name,role,score\nAlex,Student,95\nJordan,TA,98");
  const [json, setJson] = useState("");
  const [error, setError] = useState("");

  const toJson = () => {
    setError("");
    try {
      const [headers, ...records] = parseCsv(csv);
      if (!headers?.length || !records.length) throw new Error("Need header + at least 1 row.");
      if (new Set(headers).size !== headers.length || headers.some(h => !h)) throw new Error("Headers must be unique and nonempty.");
      if (records.some(row => row.length !== headers.length)) throw new Error("Every row must match the header column count.");
      setJson(JSON.stringify(records.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i]]))), null, 2));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Invalid CSV."); }
  };

  const toCsv = () => {
    setError("");
    try {
      const arr = JSON.parse(json) as Array<Record<string, unknown>>;
      if (!Array.isArray(arr) || !arr.length) { setError("JSON must be a non-empty array of objects."); return; }
      if (arr.some(row => !row || typeof row !== "object" || Array.isArray(row))) throw new Error("Expected objects.");
      const headers = [...new Set(arr.flatMap(row => Object.keys(row)))];
      setCsv(writeCsv([headers, ...arr.map(row => headers.map(h => typeof row[h] === "object" && row[h] !== null ? JSON.stringify(row[h]) : String(row[h] ?? "")))]));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid JSON array.");
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>CSV</span><textarea rows={7} value={csv} onChange={(e) => setCsv(e.target.value)} /></label>
        <label className="utility-chem-field"><span>JSON</span><textarea rows={7} value={json} onChange={(e) => setJson(e.target.value)} /></label>
      </div>
      <div className="utility-row-actions">
        <button type="button" className="utility-primary-button" onClick={toJson}><ArrowLeftRight size={14} /> CSV → JSON</button>
        <button type="button" className="utility-chip" onClick={toCsv}><ArrowLeftRight size={14} /> JSON → CSV</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
