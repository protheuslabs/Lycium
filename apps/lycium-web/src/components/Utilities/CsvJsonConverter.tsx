"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Upload } from "lucide-react";
import { csvToJson, jsonToCsv, MAX_CONVERSION_BYTES, parseCsv } from "./DataUtilityModel";
import { downloadText } from "../Flashcards/flashcardImport";
import "./csvJsonConverterRefinements.css";

type Direction = "csv-json" | "json-csv";
const sample = 'name,score,note\nAda,95,"Uses commas, carefully"\nLin,88,"Said ""great work"""';

export function CsvJsonUtility() {
  const importVersion = useRef(0);
  const [direction, setDirection] = useState<Direction>("csv-json");
  const [input, setInput] = useState(sample);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const converted = useMemo(() => {
    try {
      const output = direction === "csv-json" ? csvToJson(input) : jsonToCsv(input);
      const rows = parseCsv(direction === "csv-json" ? input : output);
      return { output, rows, error: "" };
    } catch (cause) { return { output: "", rows: [], error: cause instanceof Error ? cause.message : "Check the input format." }; }
  }, [direction, input]);

  const switchDirection = () => {
    importVersion.current += 1;
    if (converted.output) setInput(converted.output);
    setDirection((current) => current === "csv-json" ? "json-csv" : "csv-json");
    setFileName(""); setMessage(converted.error ? "Direction changed; correct the input for the new format." : "");
  };
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const version = ++importVersion.current;
    setMessage("");
    if (file.size > MAX_CONVERSION_BYTES) { setMessage("Choose a file no larger than 1 MB."); return; }
    try {
      const text = await file.text();
      if (version !== importVersion.current) return;
      const extension = file.name.toLowerCase().split(".").pop();
      const json = extension === "json" || (extension !== "csv" && text.trimStart().startsWith("["));
      setDirection(json ? "json-csv" : "csv-json"); setInput(text); setFileName(file.name);
      setMessage(`Loaded ${file.name} as ${json ? "JSON" : "CSV"}.`);
    } catch { if (version === importVersion.current) setMessage("Could not read this file."); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(converted.output); setMessage("Result copied."); }
    catch { setMessage("Clipboard access is unavailable. Download the result instead."); }
  };

  return <div className="csv-json-converter">
    <div className="csv-json-toolbar">
      <strong>{direction === "csv-json" ? "CSV → JSON" : "JSON → CSV"}</strong>
      <button type="button" onClick={switchDirection}><ArrowLeftRight size={14}/> Reverse direction</button>
    </div>
    <label className={`csv-json-import${dragging ? " is-dragging" : ""}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); setDragging(false); void readFile(event.dataTransfer.files[0]); }}>
      <Upload size={16}/><span>{fileName || "Drop a CSV or JSON file, or choose a file"}<small>Local processing · up to 1 MB</small></span>
      <input type="file" accept=".csv,.json,.txt" aria-label="Choose CSV or JSON file" onChange={(event) => { void readFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    </label>
    <div className="csv-json-panels">
      <label className="csv-json-panel"><span>{direction === "csv-json" ? "CSV input" : "JSON input"}</span>
        <textarea aria-label={direction === "csv-json" ? "CSV input" : "JSON input"} value={input} onChange={(event) => { importVersion.current += 1; setInput(event.target.value); setFileName(""); setMessage(""); }} spellCheck={false}/>
      </label>
      <label className="csv-json-panel"><span>{direction === "csv-json" ? "JSON output" : "CSV output"}</span>
        <textarea aria-label={direction === "csv-json" ? "JSON output" : "CSV output"} value={converted.output} readOnly spellCheck={false}/>
      </label>
    </div>
    {converted.error && <p role="alert" className="csv-json-error">{converted.error}</p>}
    {converted.rows.length > 0 && <div className="csv-json-preview"><strong>Table preview</strong><small>{converted.rows.length - 1} rows · {converted.rows[0].length} columns</small>
      <div><table><thead><tr>{converted.rows[0].map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead><tbody>{converted.rows.slice(1, 11).map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody></table></div>
    </div>}
    <div className="csv-json-actions">
      <button type="button" disabled={!converted.output} onClick={() => void copy()}>Copy result</button>
      <button type="button" disabled={!converted.output} onClick={() => downloadText(converted.output, `${fileName.replace(/\.[^.]+$/, "") || "converted-data"}.${direction === "csv-json" ? "json" : "csv"}`, direction === "csv-json" ? "application/json" : "text/csv")}>Download {direction === "csv-json" ? "JSON" : "CSV"}</button>
      {message && <span role="status">{message}</span>}
    </div>
  </div>;
}
