"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import "./studentUtilities.css";
import "./studyUtilityRefinements.css";

type CheckItem = { id: string; text: string; done: boolean };

const TEMPLATES: Record<string, string[]> = {
  "Exam Prep": ["Review syllabus topics", "Complete practice exam", "Review missed questions", "Pack calculator & ID"],
  "Essay Submission": ["Check thesis & outline", "Verify citations", "Proofread aloud", "Export PDF"],
  "Travel Packing": ["Charger & adapters", "Headphones", "Water bottle", "Student ID"],
};

const STORAGE_KEY = "lycium-checklist-builder-v1";

export function ChecklistBuilderUtility() {
  const [listQuery, setListQuery] = useState("");
  const [items, setItems] = useState<CheckItem[]>([]);
  const [draft, setDraft] = useState("");
  const [bulkDraft, setBulkDraft] = useState("");
  const [bulkMode, setBulkMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [resetIds, setResetIds] = useState<string[]>([]);
  const [removed, setRemoved] = useState<{ item: CheckItem; index: number } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored: unknown = JSON.parse(raw);
        if (Array.isArray(stored)) setItems(stored.filter((item): item is CheckItem =>
          Boolean(item && typeof item.id === "string" && typeof item.text === "string" && typeof item.done === "boolean"),
        ));
      }
    } catch { /* Optional */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items, loaded]);

  const doneCount = items.filter((i) => i.done).length;
  const completion = items.length ? Math.round(doneCount / items.length * 100) : 0;
  const isVisible = (item: CheckItem) => (filter === "all" || (filter === "done" ? item.done : !item.done)) && matchesUtilitySearch(listQuery, item.text);
  const visibleItems = items.filter(isVisible);
  const move = (id: string, delta: number) => setItems(current => {
    const visible = current.filter(isVisible), index = visible.findIndex(item => item.id === id);
    if (index < 0 || index + delta < 0 || index + delta >= visible.length) return current;
    const from = current.findIndex(item => item.id === id), to = current.findIndex(item => item.id === visible[index + delta]!.id);
    const next = [...current]; [next[from], next[to]] = [next[to]!, next[from]!]; return next;
  });

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        {Object.entries(TEMPLATES).map(([name, list]) => (
          <button
            key={name}
            type="button"
            className="utility-chip"
            onClick={() => {
              const added = list.map(text => ({ id: crypto.randomUUID(), text, done: false }));
              setItems(current => [...current, ...added]);
            }}
          >
            Add template: {name}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          const added = { id: crypto.randomUUID(), text: draft.trim(), done: false };
          setItems(curr => [...curr, added]);
          setDraft("");
        }}
        className="utility-row-actions"
      >
        <input aria-label="New checklist item" placeholder="Add checklist item…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <button type="button" className="utility-chip" aria-expanded={bulkMode} onClick={() => setBulkMode(v => !v)}>Paste list</button>
      {bulkMode && <form className="utility-chem-field" onSubmit={event => {
        event.preventDefault();
        const lines = bulkDraft.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        if (!lines.length || lines.length > 200) return;
        setItems(current => [...current, ...lines.map(text => ({ id: crypto.randomUUID(), text, done: false }))]); setBulkDraft(""); setBulkMode(false);
      }}><label>One item per line<textarea aria-label="Bulk checklist items" rows={4} maxLength={20000} value={bulkDraft} onChange={event => setBulkDraft(event.target.value)}/></label>
        <small>Up to 200 nonempty lines; existing items stay intact.</small><button type="submit" className="utility-primary-button" disabled={!bulkDraft.trim() || bulkDraft.split(/\r?\n/).filter(line => line.trim()).length > 200}>Add pasted items</button></form>}
      {items.length > 0 && (
        <>
          <section className="checklist-progress" aria-label="Checklist progress">
            <div><strong aria-live="polite">{doneCount} of {items.length} complete</strong><span>{completion}%</span></div>
            <div className="checklist-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={doneCount} aria-label="Completed checklist items">
              <span style={{ width: `${completion}%` }} />
            </div>
            <button type="button" className="utility-chip" disabled={!doneCount} onClick={() => { setResetIds(current => [...new Set([...current, ...items.filter(i => i.done).map(i => i.id)])]); setItems(curr => curr.map(i => ({ ...i, done: false }))); }}>
              <RotateCcw size={12} /> Uncheck all
            </button>
            {resetIds.length > 0 && <button type="button" className="utility-chip" onClick={() => { setItems(current => current.map(item => resetIds.includes(item.id) ? { ...item, done: true } : item)); setResetIds([]); }}>Undo uncheck all</button>}
          </section>
          <div className="utility-chip-row" aria-label="Filter checklist">
            {(["all", "open", "done"] as const).map(value => <button key={value} type="button" className="utility-chip" aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === "all" ? "All" : value === "open" ? "Remaining" : "Completed"}</button>)}
          </div>
          <div className="checklist-items" aria-label="Checklist items">
            <UtilityListSearch value={listQuery} onChange={setListQuery} count={items.filter(item => filter === "all" || (filter === "done" ? item.done : !item.done)).filter(item => matchesUtilitySearch(listQuery, item.text)).length} label="Checklist search"/>
          {items.filter(item => filter === "all" || (filter === "done" ? item.done : !item.done)).filter(item => matchesUtilitySearch(listQuery, item.text)).map((item) => (
              <div key={item.id} className={`checklist-item${item.done ? " is-done" : ""}${editingId === item.id ? " is-editing" : ""}`}>
                <button
                  type="button"
                  className="checklist-toggle"
                  aria-label={`Toggle ${item.text}`}
                  aria-pressed={item.done}
                  onClick={() => { setResetIds(current => current.filter(id => id !== item.id)); setItems(curr => curr.map(i => i.id === item.id ? { ...i, done: !i.done } : i)); }}
                >
                  <Check size={12} />
                </button>
                {editingId === item.id ? (
                  <form className="checklist-edit-form" onSubmit={(event) => { event.preventDefault(); const text = editDraft.trim(); if (text) setItems((curr) => curr.map((entry) => entry.id === item.id ? { ...entry, text } : entry)); setEditingId(null); }}>
                    <input autoFocus required aria-label={`Edit ${item.text}`} value={editDraft} onChange={(event) => setEditDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setEditingId(null); }} />
                    <button type="submit" className="checklist-row-action" aria-label={`Save ${item.text}`}><Save size={14} /></button>
                    <button type="button" className="checklist-row-action" aria-label="Cancel edit" onClick={() => setEditingId(null)}><X size={14} /></button>
                  </form>
                ) : (
                  <>
                    <span className="checklist-item-text">{item.text}</span>
                    <button type="button" className="checklist-row-action" aria-label={`Move ${item.text} up`} disabled={visibleItems[0]?.id === item.id} onClick={() => move(item.id, -1)}><ArrowUp size={14}/></button>
                    <button type="button" className="checklist-row-action" aria-label={`Move ${item.text} down`} disabled={visibleItems.at(-1)?.id === item.id} onClick={() => move(item.id, 1)}><ArrowDown size={14}/></button>
                    <button type="button" className="checklist-row-action" aria-label={`Edit ${item.text}`} onClick={() => { setEditingId(item.id); setEditDraft(item.text); }}><Pencil size={14} /></button>
                  </>
                )}
                <button type="button" className="checklist-row-action is-delete" aria-label={`Remove ${item.text}`} onClick={() => { setRemoved({ item, index: items.findIndex(entry => entry.id === item.id) }); setResetIds(current => current.filter(id => id !== item.id)); setItems(curr => curr.filter(i => i.id !== item.id)); }}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
          {visibleItems.length === 0 && <p role="status">No items match this filter.</p>}
        </>
      )}
      {removed && <button type="button" className="utility-chip justify-self-start" onClick={() => { setItems(current => { const next = [...current]; next.splice(removed.index, 0, removed.item); return next; }); setRemoved(null); }}><RotateCcw size={14}/> Undo removal</button>}
    </div>
  );
}
