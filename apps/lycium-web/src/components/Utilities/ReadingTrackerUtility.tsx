"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type BookProgress = { id: string; title: string; currentPage: number; totalPages: number; targetDate?: string };
const STORAGE_KEY = "lycium-reading-tracker-v1";

function requiredDailyPages(book: BookProgress): number | null {
  if (!book.targetDate || book.currentPage >= book.totalPages) return null;
  const target = Date.parse(`${book.targetDate}T00:00:00Z`);
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (!Number.isFinite(target)) return null;
  const days = Math.ceil((target - todayUtc) / 86_400_000);
  if (days < 0) return null;
  const remainingDays = Math.max(1, days);
  return Math.ceil((book.totalPages - book.currentPage) / remainingDays);
}

export function ReadingTrackerUtility() {
  const [listQuery, setListQuery] = useState("");
  const [books, setBooks] = useState<BookProgress[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("250");
  const [targetDate, setTargetDate] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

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
    if (!title.trim()) return;
    setBooks((curr) => [{ id: `bk-${Date.now()}`, title: title.trim(), currentPage: 0, totalPages: Math.max(1, Number(totalPages) || 100), ...(targetDate ? { targetDate } : {}) }, ...curr]);
    setTitle("");
    setTargetDate("");
  };

  return (
    <div className="utility-chemistry">
      <UtilitySnapshot title="Reading remaining" lines={books.filter(b => b.currentPage < b.totalPages).map(b => `${b.title} · ${b.totalPages - b.currentPage} pages remaining${b.targetDate ? ` · due ${b.targetDate}` : ""}`)}/>
      <form onSubmit={addBook} className="reading-tracker-form">
        <label>Book title<input aria-label="Book title" placeholder="Add a book to your list…" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Total pages<input type="number" min={1} aria-label="Total pages" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} /></label>
        <label>Target finish date <span>(optional)</span><input type="date" aria-label="Target finish date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></label>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add book</button>
      </form>

      {books.length > 0 && (
        <div className="reading-tracker-list" aria-label="Reading list">
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={books.filter(item => matchesUtilitySearch(listQuery, item.title)).length} label="Books search"/>
          {books.filter(item => matchesUtilitySearch(listQuery, item.title)).map((b) => {
            const pct = Math.min(100, Math.round((b.currentPage / Math.max(1, b.totalPages)) * 100));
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
                        aria-label={`Current page for ${b.title}`}
                        value={b.currentPage}
                        onChange={(e) => setBooks((curr) => curr.map((item) => (item.id === b.id ? { ...item, currentPage: Math.min(item.totalPages, Math.max(0, Number(e.target.value) || 0)) } : item)))}
                      />
                      <span>of {b.totalPages}</span>
                    </span>
                  </label>
                  {b.targetDate && <p className="reading-tracker-pace">{b.currentPage >= b.totalPages ? "Finished" : pace === null ? `Target date passed · ${b.totalPages - b.currentPage} pages left` : `${pace} pages/day to finish by ${finishDate}`}</p>}
                  <button type="button" className="utility-chip" aria-label={`Edit ${b.title}`} aria-expanded={editing === b.id} onClick={() => setEditing(editing === b.id ? null : b.id)}><Pencil size={12}/></button>
                  <button type="button" className="utility-chip" aria-label={`Remove ${b.title}`} onClick={() => setBooks((curr) => curr.filter((i) => i.id !== b.id))}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {editing === b.id && <div className="reading-tracker-form">
                  <label>Title<input value={b.title} onChange={e => { const title = e.target.value; setBooks(items => items.map(item => item.id === b.id ? { ...item, title } : item)); }}/></label>
                  <label>Total pages<input type="number" min={1} value={b.totalPages} onChange={e => { const totalPages = Math.max(1, Math.floor(Number(e.target.value) || 1)); setBooks(items => items.map(item => item.id === b.id ? { ...item, totalPages, currentPage: Math.min(item.currentPage, totalPages) } : item)); }}/></label>
                  <label>Target date<input type="date" value={b.targetDate ?? ""} onChange={e => { const targetDate = e.target.value; setBooks(items => items.map(item => item.id === b.id ? { ...item, targetDate } : item)); }}/></label>
                  <button type="button" className="utility-chip" onClick={() => setEditing(null)}>Done</button>
                </div>}
              </article>
            );
          })}
        </div>
      )}
      {books.length === 0 && <p className="reading-tracker-empty">Your reading list is empty. Add a book to start tracking pages and a target pace.</p>}
    </div>
  );
}
