"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked, Copy, Plus, Search, Trash2 } from "lucide-react";
import { citationForReference, DEFAULT_REFERENCE_MANAGER, normalizeReferences, removeReference, saveReference, searchReferences } from "./referenceManagerModel";
import type { ReferenceManagerData, SavedReference } from "./referenceManagerModel";
import type { CitationStyle } from "./AcademicAdvancedUtilityModel";

const STORAGE_KEY = "lycium-reference-manager-v1";
const EMPTY = { authors: "", title: "", year: "", publisher: "", url: "", tags: "", notes: "" };
function readData(): ReferenceManagerData {
  try { return normalizeReferences(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); } catch { return DEFAULT_REFERENCE_MANAGER; }
}
function createId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }

export function ReferenceManagerUtility() {
  const [data, setData] = useState(DEFAULT_REFERENCE_MANAGER);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => { const stored = readData(); setData(stored); setSelectedId(stored.references[0]?.id ?? ""); setLoaded(true); }, []);
  useEffect(() => { if (!loaded) return; try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { setError("Could not save to this browser's local storage."); } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const selected = data.references.find(item => item.id === selectedId);
  const visible = useMemo(() => searchReferences(data, query), [data, query]);
  useEffect(() => {
    if (selected) setForm({ authors: selected.authors, title: selected.title, year: selected.year, publisher: selected.publisher, url: selected.url, tags: selected.tags, notes: selected.notes });
    else setForm(EMPTY);
  }, [selectedId]);
  const citation = selected ? citationForReference(selected, data.style) : "";

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setMessage(""); setCopied(false);
    const reference: SavedReference = { ...form, id: selectedId || createId(), createdAt: selected?.createdAt ?? Date.now() };
    try { setData(current => saveReference(current, reference)); setSelectedId(reference.id); setMessage("Reference saved on this device."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check the reference details."); }
  };
  const startNew = () => { setSelectedId(""); setForm(EMPTY); setError(""); setMessage(""); };
  const deleteSelected = () => { if (!selected) return; setData(current => removeReference(current, selected.id)); setSelectedId(""); setMessage("Reference removed."); };
  const copyCitation = async () => { if (!citation) return; try { await navigator.clipboard.writeText(citation); setCopied(true); setMessage("Citation copied."); } catch { setMessage("Clipboard access is unavailable. Select and copy the citation text."); } };

  return <section className="reference-manager" aria-label="Reference Manager" aria-busy={!loaded}>
    <header className="reference-manager-heading"><div><span><BookMarked size={18} aria-hidden="true"/> Your references</span><p>Save sources, keep reading notes, and format citations with the Citation Formatter.</p></div><button type="button" onClick={startNew}><Plus size={15}/> Add reference</button></header>
    <div className="reference-manager-layout">
      <aside className="reference-manager-list" aria-label="Saved references">
        <label className="reference-manager-search"><Search size={15} aria-hidden="true"/><span className="sr-only">Search references</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search references"/></label>
        {!loaded ? <p className="reference-manager-empty">Loading references…</p> : visible.length ? <ul>{visible.map(reference => <li key={reference.id}><button type="button" aria-current={reference.id === selectedId ? "page" : undefined} onClick={() => { setSelectedId(reference.id); setError(""); setMessage(""); }}><strong>{reference.title}</strong><span>{reference.authors} · {reference.year}</span><small>{reference.tags || reference.publisher || "Saved reference"}</small></button></li>)}</ul> : <p className="reference-manager-empty">{query ? "No references match your search." : "No saved references yet. Add a source to build your library."}</p>}
      </aside>
      <div className="reference-manager-detail">
        <form className="reference-manager-form" onSubmit={submit}>
          <h2>{selected ? "Edit reference" : "Add a reference"}</h2>
          <label>Author(s)<input aria-label="Reference authors" value={form.authors} onChange={event => setForm(current => ({ ...current, authors: event.target.value }))} placeholder="Ada Lovelace; Alan Turing" required/></label>
          <label>Title<input aria-label="Reference title" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="Title of the source" required/></label>
          <div className="reference-manager-row"><label>Year<input aria-label="Publication year" value={form.year} onChange={event => setForm(current => ({ ...current, year: event.target.value }))} placeholder="2026" inputMode="numeric" required/></label><label>Publisher or journal<input aria-label="Publisher" value={form.publisher} onChange={event => setForm(current => ({ ...current, publisher: event.target.value }))} placeholder="Publisher or journal"/></label></div>
          <label>URL<input aria-label="Source URL" type="url" value={form.url} onChange={event => setForm(current => ({ ...current, url: event.target.value }))} placeholder="https://"/></label>
          <label>Tags<input aria-label="Reference tags" value={form.tags} onChange={event => setForm(current => ({ ...current, tags: event.target.value }))} placeholder="chemistry, exam 2"/></label>
          <label>Reading notes<textarea aria-label="Reading notes" value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} rows={3} placeholder="Why this source is useful, key pages, or follow-up questions"/></label>
          <div className="reference-manager-actions"><button type="submit">{selected ? "Save changes" : "Save reference"}</button>{selected && <button type="button" className="reference-manager-delete" onClick={deleteSelected}><Trash2 size={14}/> Delete</button>}</div>
          {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
        </form>
        {selected && <section className="reference-manager-citation" aria-label="Formatted citation"><header><h2>Citation</h2><label>Style<select aria-label="Citation style" value={data.style} onChange={event => setData(current => ({ ...current, style: event.target.value as CitationStyle }))}><option>APA</option><option>MLA</option><option>Chicago</option></select></label></header><p>{citation}</p><button type="button" onClick={copyCitation}><Copy size={14}/>{copied ? "Copied" : "Copy citation"}</button><small>Formatted with Lycium’s Citation Formatter.</small></section>}
      </div>
    </div>
  </section>;
}
