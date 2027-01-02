"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import "./studentUtilities.css";
import "./businessCanvasRefinements.css";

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

function normalizeCanvas(data: unknown): Record<string, string> {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected a canvas JSON object.");
  const record = data as Record<string, unknown>;
  if (!SECTIONS.some(section => Object.hasOwn(record, section.id))) throw new Error("No canvas sections found.");
  if (SECTIONS.some(section => Object.hasOwn(record, section.id) && typeof record[section.id] !== "string")) throw new Error("Canvas sections must contain text.");
  return Object.fromEntries(SECTIONS.map(section => [section.id, typeof record[section.id] === "string" ? record[section.id] : ""])) as Record<string, string>;
}

const STORAGE_KEY = "lycium-bmc-v1";

export function BusinessModelCanvasUtility() {
  const [blocks, setBlocks] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const importRevision = useRef(0);
  const [previous, setPrevious] = useState<Record<string, string> | null>(null);
  const [lastAction, setLastAction] = useState<"import" | "clear">("import");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
          const record = saved as Record<string, unknown>;
          setBlocks(Object.fromEntries(SECTIONS.filter(section => typeof record[section.id] === "string").map(section => [section.id, record[section.id]])) as Record<string, string>);
        }
      }
    } catch { /* Optional */ }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks)); } catch { /* Optional */ }
  }, [blocks, loaded]);

  const importCanvas = async (file: File | undefined) => {
    if (!file) return;
    const revision = ++importRevision.current;
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a JSON file under 1 MiB.");
      const next = normalizeCanvas(JSON.parse(await file.text()));
      if (revision !== importRevision.current) return;
      setPrevious(blocks);
      setLastAction("import");
      setBlocks(next);
      setError("");
    } catch (cause) { if (revision === importRevision.current) setError(cause instanceof Error ? cause.message : "Could not import canvas."); }
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(SECTIONS.map(section => [section.id, blocks[section.id] ?? ""])), null, 2)], { type: "application/json" }));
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
    <div className="utility-chemistry business-canvas-shell" inert={!loaded}>
      <div className="utility-row-actions" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
        <label className="utility-chip"><Upload size={13}/> Import JSON<input hidden type="file" accept=".json,application/json" onChange={event => { void importCanvas(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
        <button type="button" className="utility-chip" disabled={!Object.values(blocks).some(value => value.length)} onClick={() => { importRevision.current++; setPrevious(blocks); setLastAction("clear"); setBlocks({}); setError(""); }}>Clear canvas</button>
        <button type="button" className="utility-chip" onClick={exportJson}><Download size={13}/> Export JSON</button>
        <button type="button" className="utility-chip" onClick={exportMarkdown}>
          <Download size={13} /> Export Markdown
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {previous && <div role="status" className="utility-row-actions">{lastAction === "import" ? "Canvas imported." : "Canvas cleared."} <button type="button" className="utility-chip" onClick={() => { importRevision.current++; setBlocks(previous); setPrevious(null); setError(""); }}>Undo {lastAction}</button></div>}
      <div className="business-canvas-blocks" aria-label="Business model blocks">
        {SECTIONS.map((s) => (
          <label key={s.id} data-block={s.id} className="utility-chem-field">
            <span>{s.label}</span>
            <textarea
              rows={3}
              placeholder={`Add ${s.label.toLowerCase()}…`}
              value={blocks[s.id] ?? ""}
              onChange={(e) => { const value = e.target.value; importRevision.current++; setPrevious(null); setBlocks((curr) => ({ ...curr, [s.id]: value })); }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
