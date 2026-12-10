"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type BookProgress = { id: string; title: string; currentPage: number; totalPages: number };
const STORAGE_KEY = "lycium-reading-tracker-v1";

export function ReadingTrackerUtility() {
  const [books, setBooks] = useState<BookProgress[]>([]);
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("250");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setBooks(JSON.parse(raw) as BookProgress[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(books)); } catch { /* Optional */ }
  }, [books]);

  const addBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBooks((curr) => [{ id: `bk-${Date.now()}`, title: title.trim(), currentPage: 0, totalPages: Math.max(1, Number(totalPages) || 100) }, ...curr]);
    setTitle("");
  };

  return (
    <div className="utility-chemistry">
      <form onSubmit={addBook} className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <input aria-label="Book title" placeholder="Book title…" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={1} aria-label="Total pages" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} style={{ width: 84 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {books.length > 0 && (
        <div className="utility-list-card">
          {books.map((b) => {
            const pct = Math.min(100, Math.round((b.currentPage / Math.max(1, b.totalPages)) * 100));
            return (
              <div key={b.id} className="utility-list-row" style={{ flexWrap: "wrap" }}>
                <span style={{ flex: 1 }}><strong>{b.title}</strong> ({pct}%)</span>
                <div className="utility-row-actions">
                  <input
                    type="number"
                    min={0}
                    max={b.totalPages}
                    aria-label={`Current page for ${b.title}`}
                    value={b.currentPage}
                    onChange={(e) => setBooks((curr) => curr.map((item) => (item.id === b.id ? { ...item, currentPage: Math.min(item.totalPages, Math.max(0, Number(e.target.value) || 0)) } : item)))}
                    style={{ width: 68 }}
                  />
                  <small>/ {b.totalPages} p.</small>
                  <button type="button" className="utility-chip" aria-label={`Remove ${b.title}`} onClick={() => setBooks((curr) => curr.filter((i) => i.id !== b.id))}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
