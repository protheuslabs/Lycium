"use client";

import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import "./studentUtilities.css";

type DevMode = "uuid" | "base64" | "url" | "timestamp";

export function DevEncodingUtility() {
  const [mode, setMode] = useState<DevMode>("uuid");
  const [input, setInput] = useState("Hello Lycium!");
  const [decode, setDecode] = useState(false);
  const [base64Url, setBase64Url] = useState(false);
  const [uuid, setUuid] = useState("");
  const [timestamp, setTimestamp] = useState("");
  const [dateToTimestamp, setDateToTimestamp] = useState(false);
  const [isoDate, setIsoDate] = useState("");
  const [unit, setUnit] = useState<"seconds" | "milliseconds">("seconds");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  let output = "", error = "";
  try {
    if (mode === "uuid") output = uuid;
    if (mode === "base64") {
      output = decode
        ? new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(base64Url ? input.replace(/-/g, "+").replace(/_/g, "/") : input), c => c.charCodeAt(0)))
        : btoa(Array.from(new TextEncoder().encode(input), byte => String.fromCharCode(byte)).join(""));
      if (!decode && base64Url) output = output.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    if (mode === "url") output = decode ? decodeURIComponent(input) : encodeURIComponent(input);
    if (mode === "timestamp" && dateToTimestamp && isoDate.trim()) {
      const raw = isoDate.trim();
      const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(raw);
      const expected = match ? match[1] + "." + (match[2] || "").padEnd(3, "0") + "Z" : "";
      const date = new Date(raw);
      if (!match || !Number.isFinite(date.getTime()) || date.toISOString() !== expected) throw new Error("Invalid UTC date");
      output = String(date.getTime() / (unit === "seconds" ? 1000 : 1));
    }
    if (mode === "timestamp" && !dateToTimestamp && timestamp.trim()) {
      const value = Number(timestamp);
      if (!Number.isFinite(value)) throw new Error("Enter a numeric timestamp.");
      output = new Date(value * (unit === "seconds" ? 1000 : 1)).toISOString();
    }
  } catch { error = mode === "timestamp" ? (dateToTimestamp ? "Enter a valid UTC ISO date, for example 2026-01-01T00:00:00Z." : "Enter a valid Unix timestamp in the selected unit.") : "Input cannot be decoded in this format."; }

  const copy = async () => {
    try { await navigator.clipboard.writeText(output); setCopied(true); setCopyError(""); window.setTimeout(() => setCopied(false), 1400); }
    catch { setCopyError("Clipboard access is unavailable."); }
  };

  return <div className="utility-chemistry">
    <div className="utility-chip-row" role="group" aria-label="Developer tool mode">
      {([["uuid", "UUID v4"], ["base64", "Base64"], ["url", "URL"], ["timestamp", "Timestamp"]] as const).map(([id, label]) =>
        <button key={id} type="button" className="utility-chip" aria-pressed={mode === id} onClick={() => { setMode(id); setCopied(false); setCopyError(""); }}>{label}</button>)}
    </div>
    {mode === "uuid" ? <button type="button" className="utility-chip" onClick={() => setUuid(crypto.randomUUID())}><RefreshCw size={13}/> Generate UUID</button> :
      mode === "timestamp" ? <div className="utility-subgrid">
        <div className="utility-chip-row" role="group" aria-label="Timestamp conversion direction"><button type="button" className="utility-chip" aria-pressed={!dateToTimestamp} onClick={() => { setDateToTimestamp(false); setCopied(false); }}>Timestamp to UTC</button><button type="button" className="utility-chip" aria-pressed={dateToTimestamp} onClick={() => { setDateToTimestamp(true); setCopied(false); }}>UTC to timestamp</button></div>
        {dateToTimestamp ? <label className="utility-chem-field"><span>UTC ISO date</span><input placeholder="2026-01-01T00:00:00Z" value={isoDate} onChange={e => { setIsoDate(e.target.value); setCopied(false); }}/></label> : <label className="utility-chem-field"><span>Unix timestamp</span><input value={timestamp} onChange={e => { setTimestamp(e.target.value); setCopied(false); }}/></label>}
        <label className="utility-chem-field"><span>Unit</span><select value={unit} onChange={e => setUnit(e.target.value as typeof unit)}><option value="seconds">Seconds</option><option value="milliseconds">Milliseconds</option></select></label>
        <button type="button" className="utility-chip" onClick={() => { setCopied(false); if (dateToTimestamp) setIsoDate(new Date().toISOString()); else setTimestamp(String(unit === "seconds" ? Math.floor(Date.now() / 1000) : Date.now())); }}>Use current time</button>
      </div> : <>
        <div className="utility-chip-row"><button type="button" className="utility-chip" aria-pressed={!decode} onClick={() => setDecode(false)}>Encode</button><button type="button" className="utility-chip" aria-pressed={decode} onClick={() => setDecode(true)}>Decode</button></div>
        {mode === "base64" && <label className="utility-inline-check"><input type="checkbox" checked={base64Url} onChange={e => setBase64Url(e.target.checked)}/> URL-safe Base64 (no padding)</label>}
        <label className="utility-chem-field"><span>Input</span><textarea rows={4} value={input} onChange={e => { setInput(e.target.value); setCopied(false); }}/></label>
        <button type="button" className="utility-chip" disabled={!!error || !output} onClick={() => { setInput(output); setDecode(value => !value); setCopied(false); setCopyError(""); }}>Use output as input &amp; reverse direction</button>
      </>}
    <div className="utility-chem-field"><span>Output</span><textarea rows={3} readOnly aria-label="Encoded output" value={output} style={{ fontFamily: "var(--lycium-font-mono, monospace)" }}/></div>
    <div className="utility-row-actions"><button type="button" className="utility-primary-button" disabled={!output || !!error} onClick={() => void copy()}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? "Copied" : "Copy output"}</button></div>
    {(error || copyError) && <p role="alert">{error || copyError}</p>}
  </div>;
}
