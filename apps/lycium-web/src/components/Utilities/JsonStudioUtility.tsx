"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Minimize2, Sparkles } from "lucide-react";
import "./studentUtilities.css";

const SAMPLE_JSON = `{
  "app": "Lycium",
  "studio": "JSON Studio",
  "features": ["format", "minify", "validate"],
  "localOnly": true
}`;

export function JsonStudioUtility() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [copied, setCopied] = useState(false);

  const parsed = useMemo(() => {
    try {
      const value: unknown = JSON.parse(input);
      return { ok: true as const, value, error: "" };
    } catch (err) {
      return { ok: false as const, value: null, error: err instanceof Error ? err.message : "Invalid JSON" };
    }
  }, [input]);

  const formatJson = () => {
    if (parsed.ok) setInput(JSON.stringify(parsed.value, null, 2));
  };

  const minifyJson = () => {
    if (parsed.ok) setInput(JSON.stringify(parsed.value));
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const downloadJson = () => {
    const blob = new Blob([input], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="utility-primary-button" disabled={!parsed.ok} onClick={formatJson}>
          <Sparkles size={14} /> Format
        </button>
        <button type="button" className="utility-chip" disabled={!parsed.ok} onClick={minifyJson}>
          <Minimize2 size={13} /> Minify
        </button>
        <button type="button" className="utility-chip" onClick={() => void copyJson()}>
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="utility-chip" onClick={downloadJson}>
          <Download size={13} /> Download .json
        </button>
      </div>

      <textarea
        aria-label="JSON editor"
        rows={12}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
        style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.84rem" }}
      />

      {parsed.ok ? (
        <div className="utility-verdict is-pass">Valid JSON ({input.length} characters)</div>
      ) : (
        <div className="utility-verdict is-fail" role="alert">{parsed.error}</div>
      )}
    </div>
  );
}
