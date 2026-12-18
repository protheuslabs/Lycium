"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { localDateKey, parseJournalEntries } from "./dailyJournalModel";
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

  useEffect(() => {
    try { setEntries(parseJournalEntries(localStorage.getItem(STORAGE_KEY))); } catch { setSaveError("Saved journal data could not be read."); }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); setSaveError(""); } catch { setSaveError("Browser storage is unavailable. Export your entries to keep a copy."); }
  }, [entries, loaded]);

  const text = entries[dateIso] ?? "";
  const counts = useMemo(() => ({ words: (text.match(/\S+/g) ?? []).length, chars: text.length }), [text]);
  const exportEntries = () => { const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "lycium-journal-entries.json"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); };

  return (
    <div className="utility-chemistry daily-journal-workspace">
      <UtilitySnapshot title="Journal activity" lines={Object.entries(entries).filter(([, value]) => value.trim()).sort(([a], [b]) => b.localeCompare(a)).map(([date, value]) => `${date} · ${(value.match(/\S+/g) ?? []).length} words`)}/>
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <div className="journal-date-control"><button type="button" className="utility-chip" disabled={!loaded} aria-label="Previous day" onClick={() => setDateIso((date) => shiftDate(date, -1))}>←</button><label className="utility-chem-field journal-date"><span>Entry date</span><input disabled={!loaded} type="date" aria-label="Journal date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} /></label><button type="button" className="utility-chip" disabled={!loaded} aria-label="Next day" onClick={() => setDateIso((date) => shiftDate(date, 1))}>→</button><button type="button" disabled={!loaded} className="utility-chip" onClick={() => setDateIso(localDateKey())}>Today</button></div>
        <label className="utility-chem-field"><span>Search journal entries</span><input type="search" value={entrySearch} onChange={event => setEntrySearch(event.target.value)} placeholder="Search entry text"/></label>
        <label className="utility-chem-field"><span>Recorded entries</span><select aria-label="Recorded entries" disabled={!loaded || !Object.keys(entries).length} value="" onChange={event => { if (event.target.value) setDateIso(event.target.value); }}>
          <option value="">Jump to entry</option>{Object.keys(entries).filter(day => entries[day]?.trim() && entries[day]!.toLocaleLowerCase().includes(entrySearch.trim().toLocaleLowerCase())).sort().reverse().map(day => <option key={day} value={day}>{day}</option>)}
        </select></label>
        <div className="utility-chip-row">
          {PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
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
        <button type="button" className="utility-chip" onClick={exportEntries} disabled={!Object.keys(entries).length}><Download size={14}/> Export journal</button>
      </div>

      <textarea
        disabled={!loaded}
        aria-label="Journal entry"
        rows={10}
        placeholder="Write your thoughts for today…"
        value={text}
        onChange={(e) => setEntries((curr) => ({ ...curr, [dateIso]: e.target.value }))}
      />
      <div className="journal-entry-status" role="status"><span>{counts.words} words · {counts.chars} characters</span><span>{loaded ? saveError || "Saved locally" : "Loading journal…"}</span><span>{Object.keys(entries).length} day(s) recorded</span></div>
      {saveError && <p role="alert">{saveError}</p>}
    </div>
  );
}
