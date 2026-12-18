"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useEffect, useState } from "react";
import { Download, Upload } from "lucide-react";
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
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setBlocks(JSON.parse(raw) as Record<string, string>);
    } catch { /* Optional */ }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks)); } catch { /* Optional */ }
  }, [blocks, loaded]);

  const importCanvas = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a JSON file under 1 MiB.");
      const data: unknown = JSON.parse(await file.text());
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected a canvas JSON object.");
      const record = data as Record<string, unknown>;
      if (!SECTIONS.some(section => typeof record[section.id] === "string")) throw new Error("No canvas sections found.");
      setBlocks(Object.fromEntries(SECTIONS.map(section => [section.id, typeof record[section.id] === "string" ? record[section.id] : ""])) as Record<string, string>);
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not import canvas."); }
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(blocks, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "business-model-canvas.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
      <div className="utility-row-actions"><UtilityCopyButton label="Copy canvas outline" text={SECTIONS.map(s => `${s.label}\n${blocks[s.id] || "—"}`).join("\n\n")}/></div>
      <div className="utility-row-actions" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
        <label className="utility-chip"><Upload size={13}/> Import JSON<input hidden type="file" accept=".json,application/json" onChange={event => { void importCanvas(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
        <button type="button" className="utility-chip" onClick={exportJson}><Download size={13}/> Export JSON</button>
        <button type="button" className="utility-chip" onClick={exportMarkdown}>
          <Download size={13} /> Export Markdown
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
