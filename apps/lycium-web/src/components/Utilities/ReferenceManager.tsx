"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookMarked, Copy, Download, FolderPlus, Plus, Search, Trash2 } from "lucide-react";
import { assignReferencesToCollection, citationInputForReference, createReferenceCollection, DEFAULT_REFERENCE_MANAGER, normalizeReferences, removeReference, saveReference, searchReferences } from "./referenceManagerModel";
import type { ReferenceManagerData, SavedReference } from "./referenceManagerModel";
import type { CitationSourceType, CitationStyle } from "./AcademicAdvancedUtilityModel";
import { lookupReferenceMetadata } from "./referenceLookup";

const STORAGE_KEY = "lycium-reference-manager-v1";
const ALL = "__all__";
const EMPTY = { authors: "", title: "", year: "", publisher: "", url: "", tags: "", notes: "", sourceType: "book" as CitationSourceType, doi: "", isbn: "", containerTitle: "", volume: "", issue: "", pages: "" };
function readData(): ReferenceManagerData {
  try { return normalizeReferences(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); } catch { return DEFAULT_REFERENCE_MANAGER; }
}
function createId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function downloadText(text: string, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = fileName; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReferenceManagerUtility() {
  const [data, setData] = useState(DEFAULT_REFERENCE_MANAGER);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [activeCollection, setActiveCollection] = useState(ALL);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [collectionName, setCollectionName] = useState("");
  const [destinationCollection, setDestinationCollection] = useState("");
  const [exportFormat, setExportFormat] = useState<"APA" | "MLA" | "Chicago" | "BibTeX" | "RIS">("APA");
  const [citation, setCitation] = useState("");
  const [citationPending, setCitationPending] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [lookupPending, setLookupPending] = useState(false);
  const lookupController = useRef<AbortController | null>(null);

  useEffect(() => { const stored = readData(); setData(stored); setSelectedId(stored.references[0]?.id ?? ""); setLoaded(true); }, []);
  useEffect(() => { if (!loaded) return; try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { setError("Could not save to this browser's local storage."); } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);
  useEffect(() => () => lookupController.current?.abort(), []);

  const selected = data.references.find(item => item.id === selectedId);
  const visible = useMemo(() => searchReferences(data, query).filter(reference => activeCollection === ALL || (activeCollection === "__unfiled__" ? reference.collectionIds.length === 0 : reference.collectionIds.includes(activeCollection))), [data, query, activeCollection]);
  useEffect(() => {
    if (selected) setForm({ authors: selected.authors, title: selected.title, year: selected.year, publisher: selected.publisher, url: selected.url, tags: selected.tags, notes: selected.notes, sourceType: selected.sourceType, doi: selected.doi, isbn: selected.isbn, containerTitle: selected.containerTitle, volume: selected.volume, issue: selected.issue, pages: selected.pages });
    else setForm(EMPTY);
  }, [selectedId]);
  useEffect(() => {
    if (!selected) { setCitation(""); setCitationPending(false); return; }
    let active = true; setCitationPending(true);
    void import("./citationJsEngine").then(({ formatCslCitation }) => { if (active) setCitation(formatCslCitation(citationInputForReference(selected), data.style)); }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Citation styles could not be loaded."); }).finally(() => { if (active) setCitationPending(false); });
    return () => { active = false; };
  }, [selected, data.style]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); cancelLookup(); setError(""); setMessage(""); setCopied(false);
    const reference: SavedReference = { ...form, id: selectedId || createId(), createdAt: selected?.createdAt ?? Date.now(), collectionIds: selected?.collectionIds ?? [] };
    try { const next = saveReference(data, reference); setData(next); setSelectedId(reference.id); setMessage("Reference saved on this device."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check the reference details."); }
  };
  const cancelLookup = () => { lookupController.current?.abort(); setLookupPending(false); };
  const startNew = () => { cancelLookup(); setSelectedId(""); setForm(EMPTY); setError(""); setMessage(""); setIdentifier(""); };
  const deleteSelected = () => { if (!selected) return; cancelLookup(); setData(current => removeReference(current, selected.id)); setSelectedIds(ids => ids.filter(id => id !== selected.id)); setSelectedId(""); setMessage("Reference removed."); };
  const copyCitation = async () => { if (!citation) return; try { await navigator.clipboard.writeText(citation); setCopied(true); setMessage("Citation copied."); } catch { setMessage("Clipboard access is unavailable. Select and copy the citation text."); } };
  const lookup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); lookupController.current?.abort(); const controller = new AbortController(); lookupController.current = controller; setLookupPending(true); setError(""); setMessage("");
    try { const result = await lookupReferenceMetadata(identifier, fetch, controller.signal); if (!controller.signal.aborted) { setForm(current => ({ ...current, ...result })); setError(""); setMessage("Metadata found. Review every field before saving the reference."); } }
    catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Metadata lookup failed. You can enter the source manually."); }
    finally { if (!controller.signal.aborted) setLookupPending(false); }
  };
  const addCollection = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { const id = createId(); const next = createReferenceCollection(data, { id, name: collectionName, createdAt: Date.now() }); setData(next); setSelectedIds([]); setCollectionName(""); setActiveCollection(id); setMessage("Collection created."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Collection could not be created."); }
  };
  const toggleSelection = (id: string) => setSelectedIds(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  const bulkAssign = () => { if (!destinationCollection || !selectedIds.length) return; setData(current => assignReferencesToCollection(current, selectedIds, destinationCollection)); setMessage(`${selectedIds.length} reference${selectedIds.length === 1 ? "" : "s"} added to the collection.`); setSelectedIds([]); };
  const exportSelected = async () => {
    const references = data.references.filter(reference => selectedIds.includes(reference.id));
    if (!references.length) return;
    try {
      const { exportCslBibliography } = await import("./citationJsEngine"); const output = exportCslBibliography(references.map(citationInputForReference), exportFormat);
      const extension = exportFormat === "BibTeX" ? "bib" : exportFormat.toLowerCase() === "ris" ? "ris" : "txt";
      downloadText(output, `lycium-bibliography-${new Date().toISOString().slice(0, 10)}.${extension}`, "text/plain;charset=utf-8"); setMessage(`${references.length} references exported as ${exportFormat}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Bibliography export failed."); }
  };

  return <section className="reference-manager" aria-label="Reference Manager" aria-busy={!loaded}>
    <header className="reference-manager-heading"><div><span><BookMarked size={18} aria-hidden="true"/> Your references</span><p>Build collections, verify identifier lookups, and export formatted bibliographies. Saved records stay in this browser.</p></div><button type="button" onClick={startNew}><Plus size={15}/> Add reference</button></header>
    <div className="reference-manager-layout">
      <aside className="reference-manager-list" aria-label="Saved references">
        <label className="reference-manager-search"><Search size={15} aria-hidden="true"/><span className="sr-only">Search references</span><input value={query} onChange={event => { setQuery(event.target.value); setSelectedIds([]); }} placeholder="Search references"/></label>
        <label className="reference-manager-filter">Collection<select aria-label="Filter collection" value={activeCollection} onChange={event => { setActiveCollection(event.target.value); setSelectedIds([]); }}><option value={ALL}>All references · {data.references.length}</option><option value="__unfiled__">Unfiled · {data.references.filter(item => !item.collectionIds.length).length}</option>{data.collections.map(collection => <option key={collection.id} value={collection.id}>{collection.name} · {data.references.filter(item => item.collectionIds.includes(collection.id)).length}</option>)}</select></label>
        <form className="reference-manager-new-collection" onSubmit={addCollection}><label className="sr-only" htmlFor="reference-collection-name">New collection name</label><input id="reference-collection-name" value={collectionName} onChange={event => setCollectionName(event.target.value)} placeholder="New collection name" maxLength={80}/><button type="submit" aria-label="Create collection" title="Create collection"><FolderPlus size={16}/></button></form>
        {selectedIds.length > 0 && <div className="reference-manager-bulk" aria-label="Bulk reference actions"><span>{selectedIds.length} selected</span><label className="sr-only" htmlFor="reference-collection-destination">Add selection to collection</label><select id="reference-collection-destination" aria-label="Add selection to collection" value={destinationCollection} onChange={event => setDestinationCollection(event.target.value)}><option value="">Choose a collection</option>{data.collections.map(collection => <option key={collection.id} value={collection.id}>{collection.name}</option>)}</select><button type="button" onClick={bulkAssign} disabled={!destinationCollection}>Add</button><label className="sr-only" htmlFor="reference-export-format">Bibliography export format</label><select id="reference-export-format" aria-label="Bibliography export format" value={exportFormat} onChange={event => setExportFormat(event.target.value as typeof exportFormat)}><option>APA</option><option>MLA</option><option>Chicago</option><option>BibTeX</option><option>RIS</option></select><button type="button" onClick={() => void exportSelected()}><Download size={14}/> Export</button></div>}
        {!loaded ? <p className="reference-manager-empty">Loading references…</p> : visible.length ? <ul>{visible.map(reference => <li key={reference.id} className="reference-manager-item"><input type="checkbox" aria-label={`Select ${reference.title}`} checked={selectedIds.includes(reference.id)} onChange={() => toggleSelection(reference.id)}/><button type="button" aria-current={reference.id === selectedId ? "page" : undefined} onClick={() => { cancelLookup(); setSelectedId(reference.id); setError(""); setMessage(""); }}><strong>{reference.title}</strong><span>{reference.authors} · {reference.year}</span><small>{reference.tags || reference.publisher || reference.containerTitle || "Saved reference"}</small></button></li>)}</ul> : <p className="reference-manager-empty">{query ? "No references match your search." : activeCollection !== ALL ? "No references in this collection yet." : "No saved references yet. Add a source to build your library."}</p>}
      </aside>
      <div className="reference-manager-detail">
        <div className="reference-manager-form">
          <h2>{selected ? "Edit reference" : "Add a reference"}</h2>
          <form className="reference-manager-lookup" onSubmit={lookup}><label>Look up DOI or ISBN<input aria-label="Lookup DOI or ISBN" value={identifier} onChange={event => { cancelLookup(); setIdentifier(event.target.value); }} placeholder="10.1126/... or ISBN-13"/></label><button type="submit" disabled={lookupPending || !identifier.trim()}>{lookupPending ? "Looking up…" : "Find metadata"}</button><small>Only the identifier is sent to Crossref or Open Library. Nothing is saved until you review and submit.</small></form>
        </div>
        <form className="reference-manager-form" onSubmit={submit}>
          <label>Source type<select aria-label="Reference source type" value={form.sourceType} onChange={event => setForm(current => ({ ...current, sourceType: event.target.value as CitationSourceType }))}><option value="book">Book</option><option value="article-journal">Journal article</option><option value="webpage">Website</option></select></label>
          <label>Author(s)<input aria-label="Reference authors" value={form.authors} onChange={event => setForm(current => ({ ...current, authors: event.target.value }))} placeholder="Ada Lovelace; Alan Turing" required/></label>
          <label>Title<input aria-label="Reference title" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="Title of the source" required/></label>
          <div className="reference-manager-row"><label>Year<input aria-label="Publication year" value={form.year} onChange={event => setForm(current => ({ ...current, year: event.target.value }))} placeholder="2026" inputMode="numeric" required/></label><label>{form.sourceType === "article-journal" ? "Journal publisher" : "Publisher"}<input aria-label="Publisher" value={form.publisher} onChange={event => setForm(current => ({ ...current, publisher: event.target.value }))} placeholder="Publisher"/></label></div>
          {form.sourceType !== "book" && <label>{form.sourceType === "article-journal" ? "Journal or periodical" : "Website name"}<input aria-label="Container title" value={form.containerTitle} onChange={event => setForm(current => ({ ...current, containerTitle: event.target.value }))} placeholder="Source or journal name"/></label>}
          {form.sourceType === "article-journal" && <div className="reference-manager-row reference-manager-periodical"><label>Volume<input aria-label="Journal volume" value={form.volume} onChange={event => setForm(current => ({ ...current, volume: event.target.value }))}/></label><label>Issue<input aria-label="Journal issue" value={form.issue} onChange={event => setForm(current => ({ ...current, issue: event.target.value }))}/></label><label>Pages<input aria-label="Journal pages" value={form.pages} onChange={event => setForm(current => ({ ...current, pages: event.target.value }))}/></label></div>}
          <div className="reference-manager-row"><label>DOI<input aria-label="Reference DOI" value={form.doi} onChange={event => setForm(current => ({ ...current, doi: event.target.value }))} placeholder="10.xxxx/…"/></label><label>ISBN<input aria-label="Reference ISBN" value={form.isbn} onChange={event => setForm(current => ({ ...current, isbn: event.target.value }))}/></label></div>
          <label>URL<input aria-label="Source URL" type="url" value={form.url} onChange={event => setForm(current => ({ ...current, url: event.target.value }))} placeholder="https://"/></label>
          <label>Tags<input aria-label="Reference tags" value={form.tags} onChange={event => setForm(current => ({ ...current, tags: event.target.value }))} placeholder="chemistry, exam 2"/></label>
          <label>Reading notes<textarea aria-label="Reading notes" value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} rows={3} placeholder="Why this source is useful, key pages, or follow-up questions"/></label>
          <div className="reference-manager-actions"><button type="submit">{selected ? "Save changes" : "Save reference"}</button>{selected && <button type="button" className="reference-manager-delete" onClick={deleteSelected}><Trash2 size={14}/> Delete</button>}</div>
          {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
        </form>
        {selected && <section className="reference-manager-citation" aria-label="Formatted citation"><header><h2>Citation</h2><label>Style<select aria-label="Citation style" value={data.style} onChange={event => setData(current => ({ ...current, style: event.target.value as CitationStyle }))}><option>APA</option><option>MLA</option><option>Chicago</option></select></label></header><p>{citationPending ? "Formatting citation…" : citation}</p><button type="button" onClick={() => void copyCitation()} disabled={!citation}><Copy size={14}/>{copied ? "Copied" : "Copy citation"}</button><small>Formatted with Citation.js and CSL styles by the Citation Style Language project, CC BY-SA 3.0. <a href="https://citationstyles.org/" target="_blank" rel="noreferrer">About CSL styles</a>.</small></section>}
      </div>
    </div>
  </section>;
}
