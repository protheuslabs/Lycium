"use client";

import { restoreBusinessRecord } from "./dec30BusinessModel";
import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

import { requiredDailyPages, updateReadingPage, filterReadingBooks, type BookProgress, type ReadingStatus } from "./readingTrackerModel";
const STORAGE_KEY = "lycium-reading-tracker-v1";

export function ReadingTrackerUtility() {
  const [status, setStatus] = useState<ReadingStatus>("all");
  const [removed, setRemoved] = useState<{ item: BookProgress; index: number } | null>(null);
  const [listQuery, setListQuery] = useState("");
  const [books, setBooks] = useState<BookProgress[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("250");
  const [targetDate, setTargetDate] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ title: "", totalPages: "", targetDate: "" });
  const [error, setError] = useState("");
  const validPages = (value: string) => value.trim() !== "" && Number.isSafeInteger(Number(value)) && Number(value) > 0;

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setBooks(JSON.parse(raw) as BookProgress[]); } catch { /* Optional */ }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(books)); } catch { /* Optional */ }
  }, [books, loaded]);

  const addBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !validPages(totalPages)) { setError("Enter a title and a positive whole page count."); return; }
    setError("");
    setBooks((curr) => [{ id: crypto.randomUUID(), title: title.trim(), currentPage: 0, totalPages: Number(totalPages), ...(targetDate ? { targetDate } : {}) }, ...curr]);
    setTitle("");
    setTargetDate("");
  };

  const visibleBooks = filterReadingBooks(books, status).filter(item => matchesUtilitySearch(listQuery, item.title));
  return (
    <div className="utility-chemistry">
      <form onSubmit={addBook} className="reading-tracker-form">
        <label>Book title<input aria-label="Book title" placeholder="Add a book to your list…" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Total pages<input type="number" min={1} aria-label="Total pages" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} /></label>
        <label>Target finish date <span>(optional)</span><input type="date" aria-label="Target finish date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></label>
        <button type="submit" className="utility-primary-button" disabled={!loaded}><Plus size={14} /> Add book</button>
      </form>

      {error && <p role="alert">{error}</p>}
      {removed && <button type="button" className="utility-chip" onClick={() => { setBooks(current => restoreBusinessRecord(current, removed)); setRemoved(null); setStatus("all"); setListQuery(""); }}>Undo removal of {removed.item.title}</button>}
      {books.length > 0 && (
        <div className="reading-tracker-list" aria-label="Reading list">
          <div className="utility-chip-row" role="group" aria-label="Filter reading status">{([["all", "All books"], ["active", "In progress"], ["finished", "Finished"]] as const).map(([value, label]) => <button key={value} type="button" className="utility-chip" aria-pressed={status === value} onClick={() => { setStatus(value); setEditing(null); setError(""); }}>{label}</button>)}</div>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={visibleBooks.length} label="Books search"/>
          {!visibleBooks.length && <p role="status">No books match these filters.</p>}
          {visibleBooks.map((b) => {
            const pct = b.currentPage >= b.totalPages ? 100 : Math.min(99, Math.round((b.currentPage / Math.max(1, b.totalPages)) * 100));
            const pace = requiredDailyPages(b);
            const finishDate = b.targetDate ? new Date(`${b.targetDate}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
            return (
              <article key={b.id} className="reading-tracker-book">
                <header><BookOpen size={16} aria-hidden="true" /><strong>{b.title}</strong><span>{pct}%</span></header>
                <div className="reading-tracker-progress" role="progressbar" aria-label={`${b.title} reading progress`} aria-valuemin={0} aria-valuemax={b.totalPages} aria-valuenow={b.currentPage} aria-valuetext={`${b.currentPage} of ${b.totalPages} pages, ${pct}% complete`}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <div className="reading-tracker-book-details">
                  <label>Current page
                    <span className="reading-tracker-page-control">
                      <input
                        type="number"
                        min={0}
                        max={b.totalPages}
                        step={1}
                        aria-label={`Current page for ${b.title}`}
                        value={b.currentPage}
                        onChange={(e) => setBooks((curr) => curr.map((item) => (item.id === b.id ? updateReadingPage(item, e.target.value) : item)))}
                      />
                      <span>of {b.totalPages}</span>
                    </span>
                  </label>
                  {b.targetDate && <p className="reading-tracker-pace">{b.currentPage >= b.totalPages ? "Finished" : pace === null ? `Target date passed · ${b.totalPages - b.currentPage} pages left` : `${pace} pages/day to finish by ${finishDate}`}</p>}
                  <button type="button" className="utility-chip" aria-label={`Edit ${b.title}`} aria-expanded={editing === b.id} onClick={() => { setError(""); setEditing(b.id); setEditDraft({ title: b.title, totalPages: String(b.totalPages), targetDate: b.targetDate ?? "" }); }}><Pencil size={12}/></button>
                  <button type="button" className="utility-chip" aria-label={`Remove ${b.title}`} onClick={() => { setRemoved({ item: b, index: books.findIndex(item => item.id === b.id) }); if (editing === b.id) setEditing(null); setBooks(curr => curr.filter(i => i.id !== b.id)); }}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {editing === b.id && <form className="reading-tracker-form" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }} onSubmit={event => {
                  event.preventDefault();
                  if (!editDraft.title.trim() || !validPages(editDraft.totalPages)) { setError("Enter a title and a positive whole page count."); return; }
                  const totalPages = Number(editDraft.totalPages);
                  setBooks(items => items.map(item => item.id === b.id ? { ...item, title: editDraft.title.trim(), totalPages, targetDate: editDraft.targetDate, currentPage: Math.min(item.currentPage, totalPages) } : item));
                  setEditing(null); setError("");
                }}>
                  <label style={{ gridColumn: "1 / -1" }}>Title<input aria-label="Edit book title" value={editDraft.title} onChange={e => setEditDraft(d => ({ ...d, title: e.target.value }))}/></label>
                  <label>Total pages<input aria-label="Edit total pages" type="number" min={1} value={editDraft.totalPages} onChange={e => setEditDraft(d => ({ ...d, totalPages: e.target.value }))}/></label>
                  <label>Target date<input aria-label="Edit target date" type="date" value={editDraft.targetDate} onChange={e => setEditDraft(d => ({ ...d, targetDate: e.target.value }))}/></label>
                  <button type="submit" className="utility-chip">Save book</button>
                  <button type="button" className="utility-chip" onClick={() => { setEditing(null); setError(""); }}>Cancel edit</button>
                </form>}
              </article>
            );
          })}
        </div>
      )}
      {books.length === 0 && <p className="reading-tracker-empty">Your reading list is empty. Add a book to start tracking pages and a target pace.</p>}
    </div>
  );
}
