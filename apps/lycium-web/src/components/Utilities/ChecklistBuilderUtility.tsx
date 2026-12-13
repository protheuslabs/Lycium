"use client";

import { useEffect, useState } from "react";
import { Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type CheckItem = { id: string; text: string; done: boolean };

const TEMPLATES: Record<string, string[]> = {
  "Exam Prep": ["Review syllabus topics", "Complete practice exam", "Review missed questions", "Pack calculator & ID"],
  "Essay Submission": ["Check thesis & outline", "Verify citations", "Proofread aloud", "Export PDF"],
  "Travel Packing": ["Charger & adapters", "Headphones", "Water bottle", "Student ID"],
};

const STORAGE_KEY = "lycium-checklist-builder-v1";

export function ChecklistBuilderUtility() {
  const [items, setItems] = useState<CheckItem[]>([]);
  const [draft, setDraft] = useState("");
  const [loaded, setLoaded] = useState(false);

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

      {items.length > 0 && (
        <>
          <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
            <small aria-live="polite">{doneCount} / {items.length} completed</small>
            <button type="button" className="utility-chip" onClick={() => setItems((curr) => curr.map((i) => ({ ...i, done: false })))}>
              <RotateCcw size={12} /> Uncheck all
            </button>
          </div>
          <div className="utility-list-card">
            {items.map((item) => (
              <div key={item.id} className="utility-list-row">
                <button
                  type="button"
                  className="utility-chip"
                  aria-label={`Toggle ${item.text}`}
                  aria-pressed={item.done}
                  onClick={() => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
                >
                  <Check size={12} />
                </button>
                <span style={{ flex: 1, textDecoration: item.done ? "line-through" : undefined, opacity: item.done ? 0.6 : 1 }}>{item.text}</span>
                <button type="button" className="utility-chip" aria-label={`Remove ${item.text}`} onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
