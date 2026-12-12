"use client";

import { useEffect, useState } from "react";
import "./studentUtilities.css";

const PROMPTS = [
  "What was the most important thing I learned today?",
  "What is one thing I want to accomplish tomorrow?",
  "What am I grateful for today?",
];

const STORAGE_KEY = "lycium-daily-journal-v1";

export function DailyJournalUtility() {
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<Record<string, string>>({});

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setEntries(JSON.parse(raw) as Record<string, string>); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch { /* Optional */ }
  }, [entries]);

  const text = entries[dateIso] ?? "";

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <input type="date" aria-label="Journal date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} />
        <div className="utility-chip-row">
          {PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              className="utility-chip"
              onClick={() => setEntries((curr) => ({ ...curr, [dateIso]: `${curr[dateIso] ? `${curr[dateIso]}\n\n` : ""}${p}\n` }))}
            >
              Prompt {idx + 1}
            </button>
          ))}
        </div>
      </div>

      <textarea
        aria-label="Journal entry"
        rows={10}
        placeholder="Write your thoughts for today…"
        value={text}
        onChange={(e) => setEntries((curr) => ({ ...curr, [dateIso]: e.target.value }))}
      />
      <small>Saved locally in your browser by date ({Object.keys(entries).length} day(s) recorded).</small>
    </div>
  );
}
