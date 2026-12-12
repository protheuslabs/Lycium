"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import "./studentUtilities.css";

const SAMPLE_MD = `# Study Notes
- **Key concept:** Conservation of energy
- Formula: \`E = mc^2\`

1. Review lecture slides
2. Complete practice problems`;

export function MarkdownEditorUtility() {
  const [md, setMd] = useState(SAMPLE_MD);
  const [copied, setCopied] = useState(false);

  const words = md.trim() ? md.trim().split(/\s+/).length : 0;

  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { setCopied(false); }
  };

  const downloadMd = () => {
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notes.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <small>{words} words · {md.length} chars</small>
        <div className="utility-row-actions">
          <button type="button" className="utility-chip" onClick={() => void copyMd()}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="utility-primary-button" style={{ minHeight: 32, padding: "0.3rem 0.7rem" }} onClick={downloadMd}>
            <Download size={13} /> Export .md
          </button>
        </div>
      </div>

      <div className="utility-subgrid">
        <textarea
          aria-label="Markdown input"
          rows={12}
          value={md}
          onChange={(e) => setMd(e.target.value)}
          style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.84rem" }}
        />
        <div
          aria-label="Markdown preview"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: 8,
            border: "1px solid var(--lycium-color-border)",
            background: "var(--lycium-color-surface)",
            whiteSpace: "pre-wrap",
            fontSize: "0.88rem",
            lineHeight: 1.6,
            overflowY: "auto",
            maxHeight: 280,
          }}
        >
          {md}
        </div>
      </div>
    </div>
  );
}
