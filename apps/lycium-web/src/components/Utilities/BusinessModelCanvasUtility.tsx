"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import "./studentUtilities.css";

const SECTIONS = [
  { id: "partners", label: "Key Partners" },
  { id: "activities", label: "Key Activities" },
  { id: "resources", label: "Key Resources" },
  { id: "value", label: "Value Propositions" },
  { id: "relationships", label: "Customer Relationships" },
  { id: "channels", label: "Channels" },
  { id: "segments", label: "Customer Segments" },
  { id: "costs", label: "Cost Structure" },
  { id: "revenue", label: "Revenue Streams" },
] as const;

const STORAGE_KEY = "lycium-bmc-v1";

export function BusinessModelCanvasUtility() {
  const [blocks, setBlocks] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setBlocks(JSON.parse(raw) as Record<string, string>);
    } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks)); } catch { /* Optional */ }
  }, [blocks]);

  const exportMarkdown = () => {
    const md = SECTIONS.map((s) => `## ${s.label}\n${blocks[s.id] || "_Empty_"}`).join("\n\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "business-model-canvas.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="utility-chip" onClick={exportMarkdown}>
          <Download size={13} /> Export Markdown
        </button>
      </div>
      <div className="utility-subgrid">
        {SECTIONS.map((s) => (
          <label key={s.id} className="utility-chem-field">
            <span>{s.label}</span>
            <textarea
              rows={3}
              placeholder={`Add ${s.label.toLowerCase()}…`}
              value={blocks[s.id] ?? ""}
              onChange={(e) => setBlocks((curr) => ({ ...curr, [s.id]: e.target.value }))}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
