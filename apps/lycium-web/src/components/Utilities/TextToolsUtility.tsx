"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import "./studentUtilities.css";

export function TextToolsUtility() {
  const [text, setText] = useState("apple\nbanana\napple\ncherry");
  const [copied, setCopied] = useState(false);

  const lines = text.split("\n");

  return (
    <div className="utility-chemistry">
      <textarea aria-label="Text transform input" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="utility-chip-row">
        <button type="button" className="utility-chip" onClick={() => setText(text.toUpperCase())}>UPPER</button>
        <button type="button" className="utility-chip" onClick={() => setText(text.toLowerCase())}>lower</button>
        <button type="button" className="utility-chip" onClick={() => setText([...lines].sort((a, b) => a.localeCompare(b)).join("\n"))}>Sort A–Z</button>
        <button type="button" className="utility-chip" onClick={() => setText([...new Set(lines)].join("\n"))}>Deduplicate</button>
        <button
          type="button"
          className="utility-primary-button"
          style={{ minHeight: 30, padding: "0.25rem 0.65rem" }}
          onClick={async () => {
            try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* Optional */ }
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
