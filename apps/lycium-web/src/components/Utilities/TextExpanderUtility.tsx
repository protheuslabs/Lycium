"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Plus, Search, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type Snippet = { id: string; shortcut: string; title: string; body: string };
const STORAGE_KEY = "lycium-text-expander-v1";

export function TextExpanderUtility() {
  const [snippets, setSnippets] = useState<Snippet[]>([
    { id: "s1", shortcut: ";email", title: "Polite Professor Email", body: "Dear Professor,\n\nI hope this message finds you well. I am writing regarding..." },
  ]);
  const [query, setQuery] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setSnippets(JSON.parse(raw) as Snippet[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets)); } catch { /* Optional */ }
  }, [snippets]);

  const addSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSnippets((curr) => [{ id: `sn-${Date.now()}`, shortcut: shortcut.trim() || ";snippet", title: title.trim(), body: body.trim() }, ...curr]);
    setShortcut("");
    setTitle("");
    setBody("");
  };

  const filtered = snippets.filter((s) => `${s.title} ${s.shortcut} ${s.body}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <Search size={15} />
        <input aria-label="Search snippets" placeholder="Search snippets…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }} />
      </div>

      <form onSubmit={addSnippet} className="utility-list-card">
        <div className="utility-subgrid">
          <input aria-label="Shortcut" placeholder="Shortcut (e.g. ;sig)" value={shortcut} onChange={(e) => setShortcut(e.target.value)} />
          <input aria-label="Snippet title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <textarea rows={2} aria-label="Snippet body" placeholder="Snippet text…" value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Save Snippet</button>
      </form>

      <div className="utility-list-card">
        {filtered.map((s) => (
          <div key={s.id} className="utility-list-row" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <strong>{s.title}</strong> <small style={{ opacity: 0.7 }}>{s.shortcut}</small>
              <p style={{ margin: "4px 0 0", fontSize: "0.82rem", opacity: 0.85, whiteSpace: "pre-wrap" }}>{s.body}</p>
            </div>
            <div className="utility-row-actions">
              <button
                type="button"
                className="utility-chip"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(s.body);
                    setCopiedId(s.id);
                    window.setTimeout(() => setCopiedId(null), 1400);
                  } catch { /* Optional */ }
                }}
              >
                {copiedId === s.id ? <Check size={12} /> : <Copy size={12} />} {copiedId === s.id ? "Copied" : "Copy"}
              </button>
              <button type="button" className="utility-chip" aria-label={`Delete ${s.title}`} onClick={() => setSnippets((curr) => curr.filter((i) => i.id !== s.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
