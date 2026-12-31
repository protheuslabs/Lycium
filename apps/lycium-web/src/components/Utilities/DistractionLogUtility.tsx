"use client";

import { useEffect, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import { captureRemoval, restoreRemoval, type RemovedRow } from "./localListUndo";
import "./distractionLogRefinements.css";
import "./plannerEditing.css";


type Distraction = { id: string; note: string; category: "Phone" | "Social" | "Noise" | "Fatigue" | "Other"; loggedAt: string };
const STORAGE_KEY = "lycium-distraction-log-v1";

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function localDateTimeValue(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
}

export function DistractionLogUtility() {
  const [items, setItems] = useState<Distraction[]>([]);
  const [note, setNote] = useState("");
  const [loggedAt, setLoggedAt] = useState("");
  const [editingTime, setEditingTime] = useState("");
  const [error, setError] = useState("");
  const [category, setCategory] = useState<Distraction["category"]>("Phone");
  const [range, setRange] = useState<"7" | "all">("7");
  const [ledgerCategory, setLedgerCategory] = useState<Distraction["category"] | "All">("All");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<Distraction | null>(null);
  const [removed, setRemoved] = useState<RemovedRow<Distraction> | null>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as Distraction[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  const saveItems = (next: Distraction[]) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Optional */ }
    setItems(next);
  };

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const startDate = localDateKey(sevenDaysAgo);
  const endDate = localDateKey(new Date());
  const filteredItems = range === "all" ? items : items.filter((item) => {
    const date = new Date(item.loggedAt);
    return Number.isFinite(date.getTime()) && localDateKey(date) >= startDate && localDateKey(date) <= endDate;
  });

  const ledgerItems = filteredItems.filter(item => ledgerCategory === "All" || item.category === ledgerCategory);
  const counts = filteredItems.reduce<Record<string, number>>((acc, i) => {
    acc[i.category] = (acc[i.category] ?? 0) + 1;
    return acc;
  }, {});
  const topCategory = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const maxCategoryCount = Math.max(1, ...Object.values(counts));
  const exportLog = (entries: Distraction[], filtered = false) => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Logged at", "Category", "Note"], ...entries.map((item) => [item.loggedAt, item.category, item.note])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = filtered ? "lycium-distraction-filtered.csv" : "lycium-distraction-log.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!note.trim()) { setError("Enter a distraction note."); return; }
          const date = loggedAt ? new Date(loggedAt) : new Date();
          if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now()) { setError("Choose a valid past date and time."); return; }
          saveItems([{ id: crypto.randomUUID(), note: note.trim(), category, loggedAt: date.toISOString() }, ...items].sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt)));
          setNote(""); setLoggedAt(""); setError("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Distraction["category"])}>
          <option value="Phone">Phone</option>
          <option value="Social">Social</option>
          <option value="Noise">Noise</option>
          <option value="Fatigue">Fatigue</option>
          <option value="Other">Other</option>
        </select>
        <input disabled={!hydrated} aria-label="Distraction note" placeholder="What pulled your focus?" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1 }} />
        <label className="utility-chem-field"><span>Occurred at (optional)</span><input type="datetime-local" value={loggedAt} max={localDateTimeValue(new Date().toISOString())} onChange={event => setLoggedAt(event.target.value)}/></label>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Log</button>
      </form>

      {error && <p role="alert">{error}</p>}
      <section className="distraction-summary"><header><div><h3>{range === "7" ? "Past 7 days" : "All logged"}</h3><span>{filteredItems.length} interruption{filteredItems.length === 1 ? "" : "s"}</span></div><div className="utility-chip-row"><button type="button" className="utility-chip" disabled={!!editing} aria-pressed={range === "7"} onClick={() => setRange("7")}>7 days</button><button type="button" className="utility-chip" disabled={!!editing} aria-pressed={range === "all"} onClick={() => setRange("all")}>All time</button><button type="button" className="utility-chip" onClick={() => exportLog(items)} disabled={!items.length}><Download size={14} /> Export</button></div></header>
        {topCategory ? <><strong className="distraction-top">Most common: {topCategory[0]} ({topCategory[1]})</strong><div className="distraction-category-bars">{Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, count]) => <div key={name}><span>{name}</span><div role="progressbar" aria-label={`${name} distraction count`} aria-valuemin={0} aria-valuemax={maxCategoryCount} aria-valuenow={count}><i style={{ width: `${(count / maxCategoryCount) * 100}%` }} /></div><strong>{count}</strong></div>)}</div></> : <p>No interruptions in this period.</p>}
      </section>

      {removed && <div role="status" className="utility-row-actions">Entry removed. <button type="button" className="utility-chip" onClick={() => { saveItems(restoreRemoval(items, removed).sort((a,b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))); setRemoved(null); }}>Undo removal</button></div>}
      {items.length > 0 && (
        <section className="distraction-ledger">
          <h3>Recent entries <span>{ledgerItems.length}</span></h3>{editing && <p>Save or cancel the entry edit before changing the ledger filters.</p>}
          <label className="utility-chem-field"><span>Entry category</span><select disabled={!!editing} value={ledgerCategory} onChange={event => setLedgerCategory(event.target.value as typeof ledgerCategory)}>{(["All", "Phone", "Social", "Noise", "Fatigue", "Other"] as const).map(value => <option key={value}>{value}</option>)}</select></label>
          <button type="button" className="utility-chip" disabled={!ledgerItems.length} onClick={() => exportLog(ledgerItems, true)}><Download size={14}/> Export filtered entries</button>
          {ledgerItems.map((d) => (
            <div key={d.id} className="utility-list-row">
              <span><strong>[{d.category}]</strong> {d.note}<time dateTime={d.loggedAt} className="distraction-entry-time">{Number.isFinite(Date.parse(d.loggedAt)) ? new Date(d.loggedAt).toLocaleString() : "Unknown date"}</time></span>
              <button type="button" className="utility-chip" aria-label={`Edit ${d.note}`} disabled={!!editing} onClick={() => { setEditing({ ...d }); setEditingTime(localDateTimeValue(d.loggedAt)); setError(""); }}><Pencil size={12}/></button>
              <button type="button" className="utility-chip" aria-label={`Remove ${d.note}`} disabled={!!editing} onClick={() => { setRemoved(captureRemoval(items,d)); saveItems(items.filter(i => i.id !== d.id)); }}>
                <Trash2 size={12} />
              </button>
              {editing?.id === d.id && <form className="planner-inline-edit" onSubmit={event => {
                event.preventDefault(); if (!editing.note.trim()) { setError("Enter a distraction note."); return; }
                const editedDate = new Date(editingTime);
                if (!Number.isFinite(editedDate.getTime()) || editedDate.getTime() > Date.now()) { setError("Choose a valid past date and time."); return; }
                const timestamp = editingTime === localDateTimeValue(editing.loggedAt) ? editing.loggedAt : editedDate.toISOString();
                saveItems(items.map(item => item.id === editing.id ? { ...editing, loggedAt: timestamp, note: editing.note.trim() } : item).sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))); setEditing(null); setError("");
              }}><label>Note<input required maxLength={200} value={editing.note} onChange={event => setEditing({ ...editing, note: event.target.value })}/></label>
                <label>Category<select value={editing.category} onChange={event => setEditing({ ...editing, category: event.target.value as Distraction["category"] })}>{["Phone", "Social", "Noise", "Fatigue", "Other"].map(category => <option key={category}>{category}</option>)}</select></label>
                <label>Occurred at<input required type="datetime-local" max={localDateTimeValue(new Date().toISOString())} value={editingTime} onChange={event => setEditingTime(event.target.value)}/></label>
                <button type="submit">Save entry</button><button type="button" onClick={() => { setEditing(null); setError(""); }}>Cancel</button>
              </form>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
