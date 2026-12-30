"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type ArgNode = { id: string; kind: "support" | "objection" | "rebuttal"; text: string };
const STORAGE_KEY = "lycium-argument-mapper-v1";

export function ArgumentMapperUtility() {
  const [claim, setClaim] = useState("Universities should adopt open-access textbooks for introductory courses.");
  const [nodes, setNodes] = useState<ArgNode[]>([
    { id: "a1", kind: "support", text: "Reduces textbook costs for students by hundreds of dollars per semester." },
    { id: "a2", kind: "objection", text: "Some specialized courses lack up-to-date open-access editions." },
    { id: "a3", kind: "rebuttal", text: "Faculty grants can fund targeted updates for high-enrollment courses." },
  ]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [kind, setKind] = useState<ArgNode["kind"]>("support");
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<"all" | ArgNode["kind"]>("all");
  const [removed, setRemoved] = useState<{ node: ArgNode; index: number } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { claim?: string; nodes?: ArgNode[] };
        if (typeof parsed.claim === "string") setClaim(parsed.claim);
        if (parsed.nodes) setNodes(parsed.nodes);
      }
    } catch { /* Optional */ } finally { setReady(true); }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ claim, nodes })); } catch { /* Optional */ }
  }, [claim, nodes, ready]);

  const exportMd = () => {
    const md = `# Claim\n${claim}\n\n` + nodes.map((n) => `- **[${n.kind.toUpperCase()}]** ${n.text}`).join("\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "argument-map.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-field">
        <span>Central Claim / Thesis</span>
        <textarea rows={2} disabled={!ready} value={claim} onChange={(e) => setClaim(e.target.value)} />
      </label>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready || !draft.trim()) return;
          const details = { kind, text: draft.trim() };
          setNodes(curr => editing ? curr.map(node => node.id === editing ? { ...node, ...details } : node) : [...curr, { id: crypto.randomUUID(), ...details }]);
          setEditing(null);
          setDraft("");
          if (filter !== "all" && filter !== kind) setFilter(kind);
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <select aria-label="Argument node type" value={kind} onChange={(e) => setKind(e.target.value as ArgNode["kind"])}>
          <option value="support">Supporting Evidence</option>
          <option value="objection">Objection</option>
          <option value="rebuttal">Rebuttal</option>
        </select>
        <input aria-label="Argument point" placeholder="Add reason, objection, or rebuttal…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" disabled={!ready || !draft.trim()} className="utility-primary-button"><Plus size={14} /> {editing ? "Save point" : "Add"}</button>
        {editing && <button type="button" className="utility-chip" onClick={() => { setEditing(null); setDraft(""); }}>Cancel edit</button>}
      </form>

      <label className="utility-chem-field"><span>Show argument points</span>
        <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
          <option value="all">All ({nodes.length})</option>
          <option value="support">Supporting ({nodes.filter(node => node.kind === "support").length})</option>
          <option value="objection">Objections ({nodes.filter(node => node.kind === "objection").length})</option>
          <option value="rebuttal">Rebuttals ({nodes.filter(node => node.kind === "rebuttal").length})</option>
        </select>
      </label>
      <div className="utility-list-card">
        {nodes.filter(node => filter === "all" || node.kind === filter).map((n) => (
          <div key={n.id} className="utility-list-row" style={{ borderLeft: `4px solid ${n.kind === "support" ? "#16a34a" : n.kind === "objection" ? "#dc2626" : "#2563eb"}`, paddingLeft: 8 }}>
            <span style={{ flex: 1 }}>
              <strong style={{ fontSize: "0.72rem", textTransform: "uppercase", marginRight: 6 }}>{n.kind}</strong>
              {n.text}
            </span>
            <button type="button" className="utility-chip" aria-label={`Edit ${n.text}`} disabled={!ready} onClick={() => { setEditing(n.id); setKind(n.kind); setDraft(n.text); }}>Edit</button>
            <button type="button" className="utility-chip" aria-label={`Remove ${n.text}`} disabled={!ready} onClick={() => { setRemoved({ node: n, index: nodes.indexOf(n) }); setNodes((curr) => curr.filter((i) => i.id !== n.id)); if (editing === n.id) { setEditing(null); setDraft(""); } }}>
              <Trash2 size={12} />
            </button>
          </div>
        ))}
        {!nodes.some(node => filter === "all" || node.kind === filter) && <p>No matching points.</p>}
      </div>

      {removed && <div role="status">Point removed. <button type="button" className="utility-chip" onClick={() => {
        setNodes(current => [...current.slice(0, removed.index), removed.node, ...current.slice(removed.index)]);
        setRemoved(null);
      }}>Undo removal</button></div>}
      <button type="button" className="utility-chip" disabled={!ready} onClick={exportMd}>
        <Download size={13} /> Export Markdown
      </button>
    </div>
  );
}
