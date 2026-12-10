"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import "./studentUtilities.css";

export function CsvJsonUtility() {
  const [csv, setCsv] = useState("name,role,score\nAlex,Student,95\nJordan,TA,98");
  const [json, setJson] = useState("");
  const [error, setError] = useState("");

  const toJson = () => {
    setError("");
    const lines = csv.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) { setError("Need header + at least 1 row."); return; }
    const headers = lines[0]!.split(",").map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const vals = line.split(",");
      return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? "").trim()]));
    });
    setJson(JSON.stringify(rows, null, 2));
  };

  const toCsv = () => {
    setError("");
    try {
      const arr = JSON.parse(json) as Array<Record<string, unknown>>;
      if (!Array.isArray(arr) || !arr.length) { setError("JSON must be a non-empty array of objects."); return; }
      const headers = Object.keys(arr[0]!);
      const lines = [headers.join(","), ...arr.map((row) => headers.map((h) => String(row[h] ?? "")).join(","))];
      setCsv(lines.join("\n"));
    } catch {
      setError("Invalid JSON array.");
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
