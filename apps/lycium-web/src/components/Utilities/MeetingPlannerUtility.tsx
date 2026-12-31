"use client";

import { useEffect, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./plannerEditing.css";
import { captureRemoval, restoreRemovals, type RemovedRow } from "./localListUndo";
import { findMeetingActions } from "./dec31LifeModel";
import { actionMarkdown, agendaSchedule, type MeetingAction } from "./meetingPlannerModel";

type AgendaItem = { id: string; topic: string; minutes: number };
const STORAGE_KEY = "lycium-meeting-planner-v1";

export function MeetingPlannerUtility() {
  const [title, setTitle] = useState("Weekly Study Group");
  const [agenda, setAgenda] = useState<AgendaItem[]>([
    { id: "m1", topic: "Review last week's action items", minutes: 10 },
    { id: "m2", topic: "Practice problems walkthrough", minutes: 25 },
  ]);
  const [notes, setNotes] = useState("");
  const [startTime, setStartTime] = useState("");
  const [actions, setActions] = useState<MeetingAction[]>([]);
  const [actionTask, setActionTask] = useState("");
  const [actionOwner, setActionOwner] = useState("");
  const [actionDue, setActionDue] = useState("");
  const [actionFilter, setActionFilter] = useState<"all" | "open" | "done">("all");
  const [actionQuery, setActionQuery] = useState("");
  const [removedActions, setRemovedActions] = useState<RemovedRow<MeetingAction>[]>([]);
  const [editingAction, setEditingAction] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState("15");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<AgendaItem | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { title?: string; agenda?: AgendaItem[]; notes?: string; startTime?: string; actions?: MeetingAction[] };
        if (typeof parsed.title === "string") setTitle(parsed.title);
        if (parsed.agenda) setAgenda(parsed.agenda);
        if (parsed.notes !== undefined) setNotes(parsed.notes);
        if (typeof parsed.startTime === "string") setStartTime(parsed.startTime);
        if (Array.isArray(parsed.actions)) setActions(parsed.actions.filter(a => a && typeof a.id === "string" && typeof a.task === "string" && typeof a.owner === "string" && typeof a.due === "string" && typeof a.done === "boolean"));
      }
    } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, agenda, notes, startTime, actions })); } catch { /* Optional */ }
  }, [title, agenda, notes, startTime, actions, hydrated]);

  const totalMin = agenda.reduce((s, a) => s + a.minutes, 0);
  const schedule = agendaSchedule(startTime, agenda.map(item => item.minutes));
  const clearAction = () => {
    setActionTask(""); setActionOwner(""); setActionDue(""); setEditingAction(null);
  };

  const exportMd = () => {
    const md = `# ${title}\nTotal: ${totalMin} min\n\n## Agenda\n` + agenda.map((a, i) => `- ${schedule[i] ? schedule[i] + " · " : ""}${a.topic} (${a.minutes}m)`).join("\n") + `\n\n## Notes & Action Items\n${notes}` + (actions.length ? `\n\n## Follow-up checklist\n${actionMarkdown(actions)}\n` : "");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meeting-notes.md";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const moveAgenda = (id: string, direction: -1 | 1) => setAgenda(current => {
    const index = current.findIndex(item => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target]!, next[index]!]; return next;
  });

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <label className="utility-chem-field"><span>Meeting Title</span><input disabled={!hydrated} value={title} onChange={(e) => setTitle(e.target.value)} /></label>

      <label className="utility-chem-field"><span>Meeting start time (optional)</span><input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}/></label>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!topic.trim() || !Number.isSafeInteger(Number(minutes)) || Number(minutes) < 1 || Number(minutes) > 1440) return;
          setAgenda((curr) => [...curr, { id: crypto.randomUUID(), topic: topic.trim(), minutes: Number(minutes) }]);
          setTopic("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <input aria-label="Agenda topic" placeholder="Add agenda item…" value={topic} onChange={(e) => setTopic(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={1} max={1440} step={1} required aria-label="Duration minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 68 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-list-card">
        <small>Total agenda duration: <strong>{totalMin} min</strong></small>
        {agenda.map((a, index) => (
          <div key={a.id} className="utility-list-row">
            <span style={{ flex: 1 }}>{a.topic}</span>
            <small>{schedule[index] && <span>{schedule[index]} · </span>}{a.minutes}m</small>
            <button type="button" className="utility-chip" aria-label={`Move ${a.topic} up`} disabled={index === 0} onClick={() => moveAgenda(a.id, -1)}>↑</button>
            <button type="button" className="utility-chip" aria-label={`Move ${a.topic} down`} disabled={index === agenda.length - 1} onClick={() => moveAgenda(a.id, 1)}>↓</button>
            <button type="button" className="utility-chip" aria-label={`Edit ${a.topic}`} onClick={() => setEditing({ ...a })}><Pencil size={13}/></button>
            <button type="button" className="utility-chip" aria-label={`Remove ${a.topic}`} onClick={() => setAgenda((curr) => curr.filter((i) => i.id !== a.id))}>
              <Trash2 size={12} />
            </button>
            {editing?.id === a.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault(); if (!editing.topic.trim() || !Number.isSafeInteger(editing.minutes) || editing.minutes < 1 || editing.minutes > 1440) return;
              setAgenda(current => current.map(item => item.id === editing.id ? { ...editing, topic: editing.topic.trim() } : item)); setEditing(null);
            }}><label>Topic<input required value={editing.topic} onChange={event => setEditing({ ...editing, topic: event.target.value })}/></label>
              <label>Minutes<input type="number" min={1} max={1440} step={1} required value={editing.minutes} onChange={event => setEditing({ ...editing, minutes: Number(event.target.value) })}/></label>
              <button type="submit">Save topic</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </div>
        ))}
      </div>

      <label className="utility-chem-field">
        <span>Notes &amp; Action Items</span>
        <textarea rows={4} placeholder="Capture decisions and action items…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      <section className="utility-list-card" aria-label="Follow-up checklist">
        <strong>Follow-up checklist</strong>
        <small>{actions.filter(a => a.done).length} of {actions.length} complete</small>
        <div className="utility-chip-row" role="group" aria-label="Filter meeting actions">
          {(["all", "open", "done"] as const).map(value => <button key={value} type="button" className="utility-chip" aria-pressed={actionFilter === value} onClick={() => setActionFilter(value)}>{value === "all" ? "All actions" : value === "open" ? "Open" : "Completed"}</button>)}
        </div>
        <label className="utility-chem-field"><span>Search actions by task or owner</span><input type="search" value={actionQuery} onChange={event => setActionQuery(event.target.value)}/></label>
        {removedActions.length > 0 && <button type="button" className="utility-chip" onClick={() => { setActions(current => restoreRemovals(current, removedActions)); setRemovedActions([]); }}>Undo removed actions ({removedActions.length})</button>}
        {!findMeetingActions(actions, actionFilter, actionQuery).length && <p>No actions match these filters.</p>}
        {findMeetingActions(actions, actionFilter, actionQuery).map(action => <div key={action.id} className="utility-list-row">
          <label style={{ flex: "1 1 180px", overflowWrap: "anywhere" }}><input type="checkbox" checked={action.done} onChange={e => {
            const done = e.target.checked;
            setActions(curr => curr.map(a => a.id === action.id ? { ...a, done } : a));
          }}/> {action.task}</label>
          {action.owner && <small>Owner: {action.owner}</small>}{action.due && <small>Due: {action.due}</small>}
          <button type="button" className="utility-chip" aria-label={`Edit action ${action.task}`} onClick={() => {
            setEditingAction(action.id); setActionTask(action.task); setActionOwner(action.owner); setActionDue(action.due);
          }}><Pencil size={13}/></button>
          <button type="button" className="utility-chip" aria-label={`Remove action ${action.task}`} onClick={() => {
            setRemovedActions(current => [...current, captureRemoval(actions, action)]); setActions(curr => curr.filter(a => a.id !== action.id)); if (editingAction === action.id) clearAction();
          }}><Trash2 size={12}/></button>
        </div>)}
        <form className="utility-chemistry" onSubmit={e => {
          e.preventDefault();
          if (!actionTask.trim()) return;
          const patch = { task: actionTask.trim(), owner: actionOwner.trim(), due: actionDue };
          if (editingAction) setActions(curr => curr.map(a => a.id === editingAction ? { ...a, ...patch } : a));
          else setActions(curr => [...curr, { ...patch, id: crypto.randomUUID(), done: false }]);
          clearAction();
        }}>
          <label className="utility-chem-field"><span>Action item</span><input required value={actionTask} onChange={e => setActionTask(e.target.value)}/></label>
          <div className="utility-subgrid">
            <label className="utility-chem-field"><span>Owner (optional)</span><input value={actionOwner} onChange={e => setActionOwner(e.target.value)}/></label>
            <label className="utility-chem-field"><span>Due date (optional)</span><input type="date" value={actionDue} onChange={e => setActionDue(e.target.value)}/></label>
          </div>
          <div className="utility-row-actions">
            <button type="submit" className="utility-primary-button" disabled={!actionTask.trim()}>{editingAction ? "Save action" : "Add action"}</button>
            {editingAction && <button type="button" className="utility-chip" onClick={clearAction}>Cancel action edit</button>}
          </div>
        </form>
      </section>

      <button type="button" className="utility-chip" onClick={exportMd}>
        <Download size={13} /> Export Markdown
      </button>
    </div>
  );
}
