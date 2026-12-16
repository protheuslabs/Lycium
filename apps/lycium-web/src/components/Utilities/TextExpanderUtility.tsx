"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Plus, Search, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./textExpanderRefinements.css";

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
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setSnippets(JSON.parse(raw) as Snippet[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets)); } catch { /* Optional */ }
  }, [snippets, hydrated]);

  const addSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const base = shortcut.trim() || ";snippet";
    const used = new Set(snippets.map((item) => item.shortcut.toLowerCase()));
    let uniqueShortcut = base;
    let suffix = 2;
    while (used.has(uniqueShortcut.toLowerCase())) uniqueShortcut = `${base}${suffix++}`;
    setSnippets((curr) => [{ id: crypto.randomUUID(), shortcut: uniqueShortcut, title: title.trim(), body: body.trim() }, ...curr]);
    setShortcut("");
    setTitle("");
    setBody("");
  };

  const exportSnippets = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snippets, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "lycium-snippets.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filtered = snippets.filter((s) => `${s.title} ${s.shortcut} ${s.body}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="utility-chemistry text-expander">
      <div className="text-expander-search">
        <Search size={15} />
        <input aria-label="Search snippets" placeholder="Search snippets…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }} />
        <button type="button" onClick={exportSnippets} disabled={!snippets.length}><Download size={14}/> Export library</button>
      </div>

      <form onSubmit={addSnippet} className="text-expander-form">
        <div className="utility-subgrid">
          <input aria-label="Shortcut" placeholder="Shortcut (e.g. ;sig)" value={shortcut} onChange={(e) => setShortcut(e.target.value)} />
          <input aria-label="Snippet title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <textarea rows={2} aria-label="Snippet body" placeholder="Snippet text…" value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Save Snippet</button>
      </form>

      <div className="text-expander-list">
        {filtered.length === 0 && <p className="text-expander-empty">{snippets.length ? "No matching snippets." : "Save a snippet to start your library."}</p>}
        {filtered.map((s) => (
          <article key={s.id} className="text-expander-card">
            <div>
              <strong>{s.title}</strong> <code>{s.shortcut}</code>
              <p>{s.body}</p>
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
          </article>
        ))}
      </div>
    </div>
  );
}
