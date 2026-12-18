"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import { useEffect, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./plannerEditing.css";

type AgendaItem = { id: string; topic: string; minutes: number };
const STORAGE_KEY = "lycium-meeting-planner-v1";

export function MeetingPlannerUtility() {
  const [title, setTitle] = useState("Weekly Study Group");
  const [agenda, setAgenda] = useState<AgendaItem[]>([
    { id: "m1", topic: "Review last week's action items", minutes: 10 },
    { id: "m2", topic: "Practice problems walkthrough", minutes: 25 },
  ]);
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState("15");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<AgendaItem | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { title?: string; agenda?: AgendaItem[]; notes?: string };
        if (parsed.title) setTitle(parsed.title);
        if (parsed.agenda) setAgenda(parsed.agenda);
        if (parsed.notes !== undefined) setNotes(parsed.notes);
      }
    } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, agenda, notes })); } catch { /* Optional */ }
  }, [title, agenda, notes, hydrated]);

  const totalMin = agenda.reduce((s, a) => s + a.minutes, 0);

  const exportMd = () => {
    const md = `# ${title}\nTotal: ${totalMin} min\n\n## Agenda\n` + agenda.map((a) => `- ${a.topic} (${a.minutes}m)`).join("\n") + `\n\n## Notes & Action Items\n${notes}`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meeting-notes.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const moveAgenda = (id: string, direction: -1 | 1) => setAgenda(current => {
    const index = current.findIndex(item => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target]!, next[index]!]; return next;
  });

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <UtilitySnapshot title="Timed agenda" lines={agenda.map((item, index) => `${agenda.slice(0, index).reduce((n, row) => n + row.minutes, 0)} min · ${item.topic} (${item.minutes} min)`)}/>
      <label className="utility-chem-field"><span>Meeting Title</span><input disabled={!hydrated} value={title} onChange={(e) => setTitle(e.target.value)} /></label>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!topic.trim()) return;
          setAgenda((curr) => [...curr, { id: `ag-${Date.now()}`, topic: topic.trim(), minutes: Math.max(1, Number(minutes) || 10) }]);
          setTopic("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <input aria-label="Agenda topic" placeholder="Add agenda item…" value={topic} onChange={(e) => setTopic(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={1} aria-label="Duration minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 68 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-list-card">
        <small>Total agenda duration: <strong>{totalMin} min</strong></small>
        {agenda.map((a, index) => (
          <div key={a.id} className="utility-list-row">
            <span style={{ flex: 1 }}>{a.topic}</span>
            <small>{a.minutes}m</small>
            <button type="button" className="utility-chip" aria-label={`Move ${a.topic} up`} disabled={index === 0} onClick={() => moveAgenda(a.id, -1)}>↑</button>
            <button type="button" className="utility-chip" aria-label={`Move ${a.topic} down`} disabled={index === agenda.length - 1} onClick={() => moveAgenda(a.id, 1)}>↓</button>
            <button type="button" className="utility-chip" aria-label={`Edit ${a.topic}`} onClick={() => setEditing({ ...a })}><Pencil size={13}/></button>
            <button type="button" className="utility-chip" aria-label={`Remove ${a.topic}`} onClick={() => setAgenda((curr) => curr.filter((i) => i.id !== a.id))}>
              <Trash2 size={12} />
            </button>
            {editing?.id === a.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault(); if (!editing.topic.trim() || !Number.isInteger(editing.minutes) || editing.minutes < 1) return;
              setAgenda(current => current.map(item => item.id === editing.id ? { ...editing, topic: editing.topic.trim() } : item)); setEditing(null);
            }}><label>Topic<input required value={editing.topic} onChange={event => setEditing({ ...editing, topic: event.target.value })}/></label>
              <label>Minutes<input type="number" min={1} step={1} required value={editing.minutes} onChange={event => setEditing({ ...editing, minutes: Number(event.target.value) })}/></label>
              <button type="submit">Save topic</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </div>
        ))}
      </div>

      <label className="utility-chem-field">
        <span>Notes &amp; Action Items</span>
        <textarea rows={4} placeholder="Capture decisions and action items…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      <button type="button" className="utility-chip" onClick={exportMd}>
        <Download size={13} /> Export Markdown
      </button>
    </div>
  );
}
