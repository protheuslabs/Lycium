"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpenText, Check, Download, Plus, Search, X } from "lucide-react";
import { createBrowserStorageRepository } from "@lycium/data-access";
import type { LessonNoteEntry, LessonNoteFormat } from "@lycium/data-access";
import { createId, DECK_COLORS, MAX_CARDS } from "../Flashcards/flashcardDomain";
import { useFlashcardStore } from "../Flashcards/useFlashcardStore";
import NotebookRichTextEditor from "./NotebookRichTextEditor";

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
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState("");
  const [flashcardOpen, setFlashcardOpen] = useState(false);
  const [flashcardFront, setFlashcardFront] = useState("");
  const [flashcardBack, setFlashcardBack] = useState("");
  const [flashcardDeck, setFlashcardDeck] = useState("");
  const [flashcardDeckTitle, setFlashcardDeckTitle] = useState("Notebook flashcards");
  const [flashcardMessage, setFlashcardMessage] = useState("");
  const flashcards = useFlashcardStore();
  const flashcardStore = flashcards.snapshot?.store;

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
  const selectedDeckId = flashcardDeck || flashcardStore?.decks[0]?.id || "new";

  useEffect(() => setTitleDraft(null), [selectedId]);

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
    setSelectedText("");
    setFlashcardOpen(false);
    localStorage.setItem(SELECTED_NOTE_KEY, noteId(note));
    setQuery("");
  };

  const openFlashcard = (front = selectedText) => {
    setFlashcardFront(front);
    setFlashcardBack("");
    setFlashcardMessage("");
    setFlashcardDeck(current => current || flashcardStore?.decks[0]?.id || "new");
    setFlashcardOpen(true);
  };

  const addFlashcard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!flashcardStore) return setFlashcardMessage("Flashcards are still loading. Try again in a moment.");
    const front = flashcardFront.trim(), back = flashcardBack.trim();
    if (!front || !back) return setFlashcardMessage("Add text to both sides of the card.");
    if (front.length > 20_000 || back.length > 20_000) return setFlashcardMessage("Each side must be 20,000 characters or fewer.");
    const now = new Date().toISOString();
    const card = { id: createId("card"), front, back, createdAt: now, updatedAt: now };
    if (selectedDeckId === "new") {
      if (flashcardStore.decks.length >= 100) return setFlashcardMessage("Your Flashcards library has reached its 100-deck limit.");
      const deck = { id: createId("deck"), title: flashcardDeckTitle.trim() || "Notebook flashcards", description: "Created from Notebook study notes.", color: DECK_COLORS[flashcardStore.decks.length % DECK_COLORS.length].value, cards: [card], createdAt: now, updatedAt: now };
      flashcards.commit({ ...flashcardStore, decks: [...flashcardStore.decks, deck] });
      setFlashcardDeck(deck.id);
    } else {
      const deck = flashcardStore.decks.find(item => item.id === selectedDeckId);
      if (!deck) return setFlashcardMessage("Choose or create a Flashcards deck.");
      if (deck.cards.length >= MAX_CARDS) return setFlashcardMessage("This deck has reached its 5,000-card limit.");
      flashcards.commit({ ...flashcardStore, decks: flashcardStore.decks.map(item => item.id === deck.id ? { ...item, cards: [...item.cards, card], updatedAt: now } : item) });
      setFlashcardDeck(deck.id);
    }
    setFlashcardOpen(false);
    setFlashcardFront("");
    setFlashcardBack("");
    setFlashcardMessage("Flashcard saved to your local Flashcards library.");
  };

  return <section className="lycium-notebook" aria-label="Notebook" aria-busy={!loaded}>
    <header className="lycium-notebook-heading"><div><span><BookOpenText size={18} aria-hidden="true"/> Notebook</span><p>Lesson notes and personal study notes, together on this device.</p></div><button type="button" onClick={createNote}><Plus size={15}/> New note</button></header>
    <div className="lycium-notebook-layout">
      <aside className="lycium-notebook-list" aria-label="Notes">
        <label className="lycium-notebook-search"><Search size={15} aria-hidden="true"/><span className="sr-only">Search notes</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your notes"/></label>
        {!loaded ? <p className="lycium-notebook-empty">Loading notes…</p> : matching.length ? <ul>{matching.map(note => <li key={noteId(note)}><button type="button" aria-current={selected && noteId(selected) === noteId(note) ? "page" : undefined} onClick={() => { setSelectedId(noteId(note)); setSelectedText(""); setFlashcardOpen(false); localStorage.setItem(SELECTED_NOTE_KEY, noteId(note)); }}><strong>{note.sectionTitle}</strong><span>{note.courseTitle}</span><small>{note.note.replace(/[#>*_`\n]/g, " ").trim().slice(0, 88) || "No note text yet"}</small></button></li>)}</ul> : <p className="lycium-notebook-empty">{query ? "No notes match your search." : "Your lesson notes will appear here. Create a personal note to get started."}</p>}
      </aside>
      {selected ? <article className="lycium-notebook-editor" aria-label={`Editing ${selected.sectionTitle}`}>
        <div className="lycium-notebook-fields"><label>Title<input aria-label="Note title" value={titleDraft ?? selected.sectionTitle} maxLength={120} onChange={event => { const value = event.target.value; setTitleDraft(value); if (value.trim()) save(selected, { sectionTitle: value.trim() }); }} onBlur={() => setTitleDraft(null)}/></label><label>Format<select aria-label="Note format" value={selected.format} onChange={event => save(selected, { format: event.target.value as LessonNoteFormat })}>{formats.map(format => <option key={format.id} value={format.id}>{format.name}</option>)}</select></label><div style={{display:"flex",flexWrap:"wrap",gap:8}}><button className="lycium-notebook-create-card" type="button" onClick={() => {
          const filename = selected.sectionTitle.trim().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-+|-+$/g, "") || "note";
          const url = URL.createObjectURL(new Blob([selected.note], { type: "text/markdown;charset=utf-8" }));
          const link = document.createElement("a"); link.href = url; link.download = `${filename}.md`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 0);
        }}><Download size={15}/> Export note</button><button className="lycium-notebook-create-card" type="button" onClick={() => openFlashcard()}><Plus size={15}/> Create flashcard</button></div></div>
        <p className="lycium-notebook-hint">{activeFormat.hint}</p>
        <NotebookRichTextEditor key={noteId(selected)} value={selected.note || starter[selected.format]} onChange={note => save(selected, { note })}
          onSelectionChange={setSelectedText} onUseSelection={openFlashcard}/>
        {flashcardOpen && <form className="lycium-notebook-flashcard" onSubmit={addFlashcard}>
          <div className="lycium-notebook-flashcard-heading"><strong>New flashcard</strong><button type="button" aria-label="Close flashcard form" onClick={() => setFlashcardOpen(false)}><X size={16}/></button></div>
          <label>Front<textarea aria-label="Flashcard front" rows={2} maxLength={20_000} value={flashcardFront} onChange={event => setFlashcardFront(event.target.value)}/></label>
          <label>Back<textarea aria-label="Flashcard back" rows={3} maxLength={20_000} value={flashcardBack} onChange={event => setFlashcardBack(event.target.value)}/></label>
          <label>Deck<select aria-label="Flashcard deck" value={selectedDeckId} onChange={event => setFlashcardDeck(event.target.value)}>
            {flashcardStore?.decks.map(deck => <option key={deck.id} value={deck.id}>{deck.title || "Untitled deck"}</option>)}<option value="new">Create a new deck</option>
          </select></label>
          {selectedDeckId === "new" && <label>New deck name<input aria-label="New flashcard deck name" maxLength={200} value={flashcardDeckTitle} onChange={event => setFlashcardDeckTitle(event.target.value)}/></label>}
          <button type="submit"><Check size={15}/> Add to Flashcards</button>
          {flashcardMessage && <p role="status">{flashcardMessage}</p>}
        </form>}
        {flashcardMessage && !flashcardOpen && <p className="lycium-notebook-saved-status" role="status">{flashcardMessage}</p>}
        <footer>{selected.personal ? "Personal note" : `Lesson note · ${selected.courseTitle}`} · Saved on this device · Markdown text remains portable</footer>
      </article> : <div className="lycium-notebook-welcome"><BookOpenText size={28}/><h2>{loaded && !notes.length ? "Start a notebook" : "Choose a note"}</h2><p>{loaded && !notes.length ? "Notes you write inside a course will also appear here." : "Select a note from your library to read or edit it."}</p>{loaded && !notes.length && <button type="button" onClick={createNote}>Create a note</button>}</div>}
    </div>
  </section>;
}
