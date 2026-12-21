"use client";

import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import "./studentUtilities.css";

type DevMode = "uuid" | "base64" | "url" | "timestamp";

function createUuidV7(now = Date.now()) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let timestamp = BigInt(Math.max(0, Math.floor(now))) & 0xffffffffffffn;
  for (let index = 5; index >= 0; index--) { bytes[index] = Number(timestamp & 0xffn); timestamp >>= 8n; }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function DevEncodingUtility() {
  const [mode, setMode] = useState<DevMode>("uuid");
  const [input, setInput] = useState("Hello Lycium!");
  const [decode, setDecode] = useState(false);
  const [uuid, setUuid] = useState("");
  const [uuidVersion, setUuidVersion] = useState<"v4" | "v7">("v4");
  const [timestamp, setTimestamp] = useState("");
  const [unit, setUnit] = useState<"seconds" | "milliseconds">("seconds");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  let output = "", error = "";
  try {
    if (mode === "uuid") output = uuid;
    if (mode === "base64") {
      output = decode
        ? new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(input), c => c.charCodeAt(0)))
        : btoa(Array.from(new TextEncoder().encode(input), byte => String.fromCharCode(byte)).join(""));
    }
    if (mode === "url") output = decode ? decodeURIComponent(input) : encodeURIComponent(input);
    if (mode === "timestamp" && timestamp.trim()) {
      const value = Number(timestamp);
      if (!Number.isFinite(value)) throw new Error("Enter a numeric timestamp.");
      output = new Date(value * (unit === "seconds" ? 1000 : 1)).toISOString();
    }
  } catch { error = mode === "timestamp" ? "Enter a valid Unix timestamp in the selected unit." : "Input cannot be decoded in this format."; }

  const copy = async () => {
    try { await navigator.clipboard.writeText(output); setCopied(true); setCopyError(""); window.setTimeout(() => setCopied(false), 1400); }
    catch { setCopyError("Clipboard access is unavailable."); }
  };

  return <div className="utility-chemistry">
    <div className="utility-chip-row" role="group" aria-label="Developer tool mode">
      {([["uuid", "UUID v4"], ["base64", "Base64"], ["url", "URL"], ["timestamp", "Timestamp"]] as const).map(([id, label]) =>
        <button key={id} type="button" className="utility-chip" aria-pressed={mode === id} onClick={() => { setMode(id); setCopied(false); setCopyError(""); }}>{label}</button>)}
    </div>
    {mode === "uuid" ? <div className="utility-uuid-controls"><label className="utility-chem-field"><span>UUID version</span><select value={uuidVersion} onChange={event=>setUuidVersion(event.target.value as typeof uuidVersion)}><option value="v4">Version 4 · random</option><option value="v7">Version 7 · time-ordered</option></select></label><button type="button" className="utility-chip" onClick={() => setUuid(uuidVersion === "v7" ? createUuidV7() : crypto.randomUUID())}><RefreshCw size={13}/> Generate UUID {uuidVersion}</button><small>UUID v7 includes the current Unix timestamp in its leading bits; avoid using it where creation time must remain private.</small></div> :
      mode === "timestamp" ? <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Unix timestamp</span><input value={timestamp} onChange={e => setTimestamp(e.target.value)}/></label>
        <label className="utility-chem-field"><span>Unit</span><select value={unit} onChange={e => setUnit(e.target.value as typeof unit)}><option value="seconds">Seconds</option><option value="milliseconds">Milliseconds</option></select></label>
        <button type="button" className="utility-chip" onClick={() => setTimestamp(String(unit === "seconds" ? Math.floor(Date.now() / 1000) : Date.now()))}>Use current time</button>
      </div> : <>
        <div className="utility-chip-row"><button type="button" className="utility-chip" aria-pressed={!decode} onClick={() => setDecode(false)}>Encode</button><button type="button" className="utility-chip" aria-pressed={decode} onClick={() => setDecode(true)}>Decode</button></div>
        <label className="utility-chem-field"><span>Input</span><textarea rows={4} value={input} onChange={e => setInput(e.target.value)}/></label>
      </>}
    <div className="utility-chem-field"><span>Output</span><textarea rows={3} readOnly aria-label="Encoded output" value={output} style={{ fontFamily: "var(--lycium-font-mono, monospace)" }}/></div>
    <div className="utility-row-actions"><button type="button" className="utility-primary-button" disabled={!output || !!error} onClick={() => void copy()}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? "Copied" : "Copy output"}</button></div>
    {(error || copyError) && <p role="alert">{error || copyError}</p>}
  </div>;
}
