"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import "./studentUtilities.css";
import "./textExpanderRefinements.css";

import { importSnippetLibrary, restoreDeletedSnippet, uniqueSnippetShortcut, type Snippet } from "./textExpanderModel";
const STORAGE_KEY = "lycium-text-expander-v1";

export function TextExpanderUtility() {
  const [snippets, setSnippets] = useState<Snippet[]>([
    { id: "s1", shortcut: ";email", title: "Polite Professor Email", body: "Dear Professor,\n\nI hope this message finds you well. I am writing regarding..." },
  ]);
  const [deleted, setDeleted] = useState<Array<{ snippet: Snippet; index: number }>>([]);
  const [query, setQuery] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [importing, setImporting] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const latestSnippets = useRef(snippets);
  latestSnippets.current = snippets;

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setSnippets(JSON.parse(raw) as Snippet[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets)); } catch { /* Optional */ }
  }, [snippets, hydrated]);

  const resetDraft = () => { setEditingId(null); setShortcut(""); setTitle(""); setBody(""); };
  const addSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hydrated || !title.trim() || !body.trim()) return;
    const unique = uniqueSnippetShortcut(shortcut, snippets, editingId ?? undefined);
    const value = { shortcut: unique, title: title.trim(), body };
    setSnippets(curr => editingId
      ? curr.map(item => item.id === editingId ? { ...item, ...value, importedFromShortcut: undefined } : item)
      : [{ id: crypto.randomUUID(), ...value }, ...curr]);
    setStatus(editingId ? "Snippet updated." : "Snippet saved.");
    resetDraft();
  };

  const importLibrary = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a library smaller than 2 MiB.");
      const text = await file.text();
      const result = importSnippetLibrary(text, latestSnippets.current, () => crypto.randomUUID());
      setSnippets(result.snippets);
      setStatus(`Imported ${result.added} snippets; existing snippets were preserved.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not import the library.");
    } finally { setImporting(false); if (upload.current) upload.current.value = ""; }
  };

  const exportSnippets = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snippets, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "lycium-snippets.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filtered = snippets.filter((s) => `${s.title} ${s.shortcut} ${s.body}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="utility-chemistry text-expander" inert={!hydrated}>
      <div className="text-expander-search">
        <Search size={15} />
        <input aria-label="Search snippets" placeholder="Search snippets…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }} />
        <input type="file" hidden ref={upload} accept=".json,application/json" aria-label="Import snippet JSON" onChange={event => void importLibrary(event.target.files?.[0])} />
        <button type="button" disabled={importing} onClick={() => upload.current?.click()}><Upload size={14}/> Import library</button>
        <button type="button" onClick={exportSnippets} disabled={!snippets.length}><Download size={14}/> Export library</button>
      </div>

      <p className="text-expander-status" role="status" aria-live="polite">{status}</p>
      {deleted.length > 0 && <button type="button" className="utility-chip" onClick={() => {
        const last = deleted[deleted.length - 1];
        setSnippets(curr => restoreDeletedSnippet(curr, last));
        setDeleted(curr => curr.slice(0, -1)); setStatus("Snippet restored.");
      }}>Undo delete {deleted[deleted.length - 1].snippet.title}</button>}
      <form onSubmit={addSnippet} className="text-expander-form">
        <div className="utility-subgrid">
          <input aria-label="Shortcut" placeholder="Shortcut (e.g. ;sig)" value={shortcut} onChange={(e) => setShortcut(e.target.value)} />
          <input aria-label="Snippet title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <textarea rows={2} aria-label="Snippet body" placeholder="Snippet text…" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="utility-chip-row">
          <button type="submit" className="utility-primary-button" disabled={!title.trim() || !body.trim()}>{editingId ? <Check size={14}/> : <Plus size={14}/>} {editingId ? "Update Snippet" : "Save Snippet"}</button>
          {editingId && <button type="button" className="utility-chip" onClick={resetDraft}>Cancel edit</button>}
        </div>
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
              <button type="button" className="utility-chip" aria-label={`Edit ${s.title}`} onClick={() => { setEditingId(s.id); setShortcut(s.shortcut); setTitle(s.title); setBody(s.body); }}><Pencil size={12}/> Edit</button>
              <button type="button" className="utility-chip" aria-label={`Delete ${s.title}`} onClick={() => { if (editingId === s.id) resetDraft(); setDeleted(curr => [...curr.slice(-19), { snippet: s, index: snippets.findIndex(item => item.id === s.id) }]); setSnippets(curr => curr.filter(item => item.id !== s.id)); setStatus("Snippet deleted."); }}>
                <Trash2 size={12} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
