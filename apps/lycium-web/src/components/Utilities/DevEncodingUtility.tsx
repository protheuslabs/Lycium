"use client";

import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import "./studentUtilities.css";

type DevMode = "uuid" | "base64" | "url" | "timestamp";

export function DevEncodingUtility() {
  const [mode, setMode] = useState<DevMode>("uuid");
  const [input, setInput] = useState("Hello Lycium!");
  const [uuid, setUuid] = useState(() => (typeof crypto !== "undefined" ? crypto.randomUUID() : ""));
  const [ts, setTs] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [copied, setCopied] = useState(false);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch { setCopied(false); }
  };

  let output = "";
  if (mode === "base64") {
    try { output = btoa(unescape(encodeURIComponent(input))); } catch { output = "Invalid input"; }
  } else if (mode === "url") {
    try { output = encodeURIComponent(input); } catch { output = "Invalid input"; }
  } else if (mode === "timestamp") {
    const n = Number(ts);
    output = Number.isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n).toISOString() : "Invalid timestamp";
  }

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row" role="group" aria-label="Developer tool mode">
        <button type="button" className="utility-chip" aria-pressed={mode === "uuid"} onClick={() => setMode("uuid")}>UUID v4</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "base64"} onClick={() => setMode("base64")}>Base64</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "url"} onClick={() => setMode("url")}>URL Encode</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "timestamp"} onClick={() => setMode("timestamp")}>Timestamp</button>
      </div>

      {mode === "uuid" ? (
        <div className="utility-row-actions">
          <input aria-label="Generated UUID" readOnly value={uuid} style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)" }} />
          <button type="button" className="utility-chip" onClick={() => setUuid(crypto.randomUUID())}><RefreshCw size={13} /> New</button>
          <button type="button" className="utility-primary-button" onClick={() => void copyText(uuid)}>{copied ? <Check size={13} /> : <Copy size={13} />} Copy</button>
        </div>
      ) : mode === "timestamp" ? (
        <div className="utility-chemistry">
          <input aria-label="Unix timestamp" value={ts} onChange={(e) => setTs(e.target.value)} />
          <div className="utility-verdict is-pass">{output}</div>
        </div>
      ) : (
        <div className="utility-chemistry">
          <textarea rows={3} aria-label="Input text" value={input} onChange={(e) => setInput(e.target.value)} />
          <div className="utility-row-actions">
            <input readOnly aria-label="Encoded output" value={output} style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)" }} />
            <button type="button" className="utility-primary-button" onClick={() => void copyText(output)}>{copied ? <Check size={13} /> : <Copy size={13} />} Copy</button>
          </div>
        </div>
      )}
    </div>
  );
}
