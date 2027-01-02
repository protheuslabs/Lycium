"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { findJournalDates, localDateKey, mergeJournalBackup, parseJournalBackup, parseJournalEntries } from "./dailyJournalModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";
import "./dailyJournalRefinements.css";

const PROMPTS = [
  "What was the most important thing I learned today?",
  "What is one thing I want to accomplish tomorrow?",
  "What am I grateful for today?",
];

const STORAGE_KEY = "lycium-daily-journal-v1";

function shiftDate(dateIso: string, days: number) {
  const date = new Date(`${dateIso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

export function DailyJournalUtility() {
  const [entrySearch, setEntrySearch] = useState("");
  const [dateIso, setDateIso] = useState(() => localDateKey());
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [pendingBackup, setPendingBackup] = useState<Record<string, string> | null>(null);
  const [importMessage, setImportMessage] = useState("");
  const [importError, setImportError] = useState("");
  const [readingBackup, setReadingBackup] = useState(false);

  useEffect(() => {
    try { setEntries(parseJournalEntries(localStorage.getItem(STORAGE_KEY))); } catch { setSaveError("Saved journal data could not be read."); }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); setSaveError(""); } catch { setSaveError("Browser storage is unavailable. Export your entries to keep a copy."); }
  }, [entries, loaded]);

  const text = entries[dateIso] ?? "";
  const recordedDays = findJournalDates(entries, "");
  const matchingDays = findJournalDates(entries, entrySearch);
  const counts = useMemo(() => ({ words: (text.match(/\S+/g) ?? []).length, chars: text.length }), [text]);
  const importPreview = pendingBackup ? mergeJournalBackup(entries, pendingBackup) : null;
  const exportEntries = () => { const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "lycium-journal-entries.json"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); };

  return (
    <div className="utility-chemistry daily-journal-workspace">
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <div className="journal-date-control"><button type="button" className="utility-chip" disabled={!loaded} aria-label="Previous day" onClick={() => setDateIso((date) => shiftDate(date, -1))}>←</button><label className="utility-chem-field journal-date"><span>Entry date</span><input disabled={!loaded} type="date" aria-label="Journal date" value={dateIso} onChange={(e) => { if (e.target.value) setDateIso(e.target.value); }} /></label><button type="button" className="utility-chip" disabled={!loaded} aria-label="Next day" onClick={() => setDateIso((date) => shiftDate(date, 1))}>→</button><button type="button" disabled={!loaded} className="utility-chip" onClick={() => setDateIso(localDateKey())}>Today</button></div>
        <label className="utility-chem-field"><span>Search journal entries</span><input type="search" value={entrySearch} onChange={event => setEntrySearch(event.target.value)} placeholder="Search entry text or date"/></label>
        <label className="utility-chem-field"><span>Recorded entries</span><select aria-label="Recorded entries" disabled={!loaded || !matchingDays.length} value="" onChange={event => { if (event.target.value) setDateIso(event.target.value); }}>
          <option value="">Jump to entry</option>{matchingDays.map(day => <option key={day} value={day}>{day}</option>)}
        </select></label>
        {entrySearch.trim() && <div className="utility-row-actions"><span role="status">{matchingDays.length} matching {matchingDays.length === 1 ? "entry" : "entries"}</span><button type="button" className="utility-chip" onClick={() => setEntrySearch("")}>Clear journal search</button></div>}
        <div className="utility-chip-row">
          {PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              disabled={!loaded}
              className="utility-chip"
              onClick={() => setEntries((curr) => {
                const current = curr[dateIso] ?? "";
                if (current.includes(p)) return curr;
                return { ...curr, [dateIso]: `${current}${current.trim() ? "\n\n" : ""}${p}\n` };
              })}
            >
              Prompt {idx + 1}
            </button>
          ))}
        </div>
        <label className="utility-chem-field" style={{ minWidth: 0, maxWidth: "100%" }}><span>Import journal backup (JSON, max 2 MB)</span><input style={{ minWidth: 0, maxWidth: "100%" }} type="file" accept=".json,application/json" disabled={!loaded || readingBackup} onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (!file) return;
          setImportError(""); setImportMessage(""); setPendingBackup(null); setReadingBackup(true);
          try {
            if (file.size > 2 * 1024 * 1024) throw new Error("Backup must be 2 MB or smaller.");
            setPendingBackup(parseJournalBackup(await file.text()));
          } catch (error) { setImportError(error instanceof Error ? error.message : "Backup could not be read."); }
          finally { setReadingBackup(false); }
        }}/></label>
        <button type="button" className="utility-chip" onClick={exportEntries} disabled={!Object.keys(entries).length}><Download size={14}/> Export journal</button>
      </div>

      {importPreview && pendingBackup && <div className="utility-row-actions" style={{ flexWrap: "wrap" }}><span>{importPreview.added} new {importPreview.added === 1 ? "entry" : "entries"} · {importPreview.skipped} existing {importPreview.skipped === 1 ? "date" : "dates"} kept</span><button type="button" className="utility-chip" onClick={() => {
        const result = mergeJournalBackup(entries, pendingBackup);
        setEntries(result.entries); setPendingBackup(null); setImportMessage(`Imported ${result.added} ${result.added === 1 ? "entry" : "entries"}; kept ${result.skipped} existing ${result.skipped === 1 ? "date" : "dates"}.`);
      }}>Import missing dates</button><button type="button" className="utility-chip" onClick={() => setPendingBackup(null)}>Cancel import</button></div>}
      {importMessage && <p aria-live="polite">{importMessage}</p>}{importError && <p role="alert">{importError}</p>}
      <textarea
        disabled={!loaded}
        aria-label="Journal entry"
        rows={10}
        placeholder="Write your thoughts for today…"
        value={text}
        onChange={(e) => { const value = e.target.value; setEntries((curr) => ({ ...curr, [dateIso]: value })); }}
      />
      <div className="journal-entry-status" role="status"><span>{counts.words} words · {counts.chars} characters</span><span>{loaded ? saveError || "Saved locally" : "Loading journal…"}</span><span>{recordedDays.length} day(s) recorded</span></div>
      {saveError && <p role="alert">{saveError}</p>}
    </div>
  );
}
