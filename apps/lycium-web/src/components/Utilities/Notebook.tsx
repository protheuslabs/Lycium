"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenText, Plus, Search } from "lucide-react";
import { createBrowserStorageRepository } from "@lycium/data-access";
import type { LessonNoteEntry, LessonNoteFormat } from "@lycium/data-access";

const storage = createBrowserStorageRepository();
const SELECTED_NOTE_KEY = "lycium-notebook-selected-v1";
const noteId = (note: Pick<LessonNoteEntry, "courseKey" | "sectionKey">) => `${note.courseKey}\u0000${note.sectionKey}`;
const formats: { id: LessonNoteFormat; name: string; hint: string }[] = [
  { id: "markdown", name: "Markdown", hint: "Use headings, lists, and plain text to organize your notes." },
  { id: "cornell", name: "Cornell notes", hint: "Separate key cues from detailed notes, then summarize the lesson." },
  { id: "outline", name: "Outline", hint: "Organize ideas from main topics to supporting details." },
  { id: "active-recall", name: "Active recall", hint: "Write questions first, then add answers to test yourself." },
  { id: "feynman", name: "Feynman explanation", hint: "Explain the idea simply, find gaps, then clarify them." },
];
const starter: Record<LessonNoteFormat, string> = {
  markdown: "# New note\n\n",
  cornell: "## Cues and questions\n\n## Notes\n\n## Summary\n",
  outline: "# Main idea\n\n- Supporting detail\n  - Example\n",
  "active-recall": "## Questions\n\n1. \n\n## Answers\n\n1. \n",
  feynman: "## Explain it simply\n\n## What is still unclear?\n\n## Refined explanation\n",
};

export function NotebookUtility() {
  const [notes, setNotes] = useState<LessonNoteEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [titleDraft, setTitleDraft] = useState("");

  useEffect(() => {
    const found = storage.readLessonNotes();
    setNotes(found);
    const savedSelection = localStorage.getItem(SELECTED_NOTE_KEY) || "";
    setSelectedId(found.some(note => noteId(note) === savedSelection) ? savedSelection : found[0] ? noteId(found[0]) : "");
    setLoaded(true);
  }, []);

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key?.startsWith("lycium-lesson-note-")) setNotes(storage.readLessonNotes());
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const matching = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return notes.filter(note => !normalized || `${note.sectionTitle} ${note.courseTitle} ${note.note}`.toLowerCase().includes(normalized));
  }, [notes, query]);
  const selected = notes.find(note => noteId(note) === selectedId) ?? matching[0];
  const activeFormat = formats.find(format => format.id === selected?.format) ?? formats[0];

  useEffect(() => setTitleDraft(selected?.sectionTitle ?? ""), [selectedId, selected?.sectionTitle]);

  const save = (note: LessonNoteEntry, updates: Partial<LessonNoteEntry>) => {
    const next = { ...note, ...updates };
    storage.writeLessonNote(next.courseKey, next.sectionKey, next.note, { storageKey: next.storageKey, courseTitle: next.courseTitle, sectionTitle: next.sectionTitle, format: next.format, personal: next.personal });
    setNotes(current => current.some(item => noteId(item) === noteId(next)) ? current.map(item => noteId(item) === noteId(next) ? next : item) : [next, ...current]);
  };

  const createNote = () => {
    const sectionKey = `note-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now()}`;
    const note: LessonNoteEntry = { courseKey: "notebook", sectionKey, storageKey: `lycium-lesson-note-notebook-${sectionKey}`, courseTitle: "Personal notes", sectionTitle: "Untitled note", note: starter.markdown, format: "markdown", personal: true };
    save(note, {});
    setSelectedId(noteId(note));
    localStorage.setItem(SELECTED_NOTE_KEY, noteId(note));
    setQuery("");
  };

  return <section className="lycium-notebook" aria-label="Notebook" aria-busy={!loaded}>
    <header className="lycium-notebook-heading"><div><span><BookOpenText size={18} aria-hidden="true"/> Your notes</span><p>Lesson notes and personal study notes, together on this device.</p></div><button type="button" onClick={createNote}><Plus size={15}/> New note</button></header>
    <div className="lycium-notebook-layout">
      <aside className="lycium-notebook-list" aria-label="Notes">
        <label className="lycium-notebook-search"><Search size={15} aria-hidden="true"/><span className="sr-only">Search notes</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your notes"/></label>
        {!loaded ? <p className="lycium-notebook-empty">Loading notes…</p> : matching.length ? <ul>{matching.map(note => <li key={noteId(note)}><button type="button" aria-current={selected && noteId(selected) === noteId(note) ? "page" : undefined} onClick={() => { setSelectedId(noteId(note)); localStorage.setItem(SELECTED_NOTE_KEY, noteId(note)); }}><strong>{note.sectionTitle}</strong><span>{note.courseTitle}</span><small>{note.note.replace(/[#>*_`\n]/g, " ").trim().slice(0, 88) || "No note text yet"}</small></button></li>)}</ul> : <p className="lycium-notebook-empty">{query ? "No notes match your search." : "Your lesson notes will appear here. Create a personal note to get started."}</p>}
      </aside>
      {selected ? <article className="lycium-notebook-editor" aria-label={`Editing ${selected.sectionTitle}`}>
        <div className="lycium-notebook-fields"><label>Title<input aria-label="Note title" value={titleDraft} maxLength={120} onChange={event => { setTitleDraft(event.target.value); save(selected, { sectionTitle: event.target.value || "Untitled note" }); }}/></label><label>Format<select aria-label="Note format" value={selected.format} onChange={event => save(selected, { format: event.target.value as LessonNoteFormat })}>{formats.map(format => <option key={format.id} value={format.id}>{format.name}</option>)}</select></label></div>
        <p className="lycium-notebook-hint">{activeFormat.hint}</p>
        <label><span className="sr-only">Note contents</span><textarea aria-label="Note contents" value={selected.note} onChange={event => save(selected, { note: event.target.value })} placeholder={starter[selected.format]}/></label>
        <footer>{selected.personal ? "Personal note" : `Lesson note · ${selected.courseTitle}`} · Saved on this device</footer>
      </article> : <div className="lycium-notebook-welcome"><BookOpenText size={28}/><h2>{loaded && !notes.length ? "Start a notebook" : "Choose a note"}</h2><p>{loaded && !notes.length ? "Notes you write inside a course will also appear here." : "Select a note from your library to read or edit it."}</p>{loaded && !notes.length && <button type="button" onClick={createNote}>Create a note</button>}</div>}
    </div>
  </section>;
}
