"use client";

import { useEffect, useState } from "react";
import { Download, Pencil, Play, Square, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./studyTrackerRefinements.css";
import { editTimeEntry, secondsOnLocalDay, type TimeEntry } from "./timeTrackerModel";

const STORAGE_KEY = "lycium-time-tracker-v1";
const ACTIVE_KEY = "lycium-time-tracker-active-v1";
type ActiveTimer = { id: string; startedAt: number; activity: string; project: string };

function elapsedAt(startedAt: number, now: number) {
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatEndedAt(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "Date unavailable";
}

export function TimeTrackerUtility() {
  const [activity, setActivity] = useState("");
  const [project, setProject] = useState("Study");
  const [timer, setTimer] = useState<ActiveTimer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [todayTimerSeconds, setTodayTimerSeconds] = useState(0);
  const [todayKey, setTodayKey] = useState(() => localDay(new Date()));
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const [editSeconds, setEditSeconds] = useState("");
  const [ready, setReady] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [deleted, setDeleted] = useState<{ entry: TimeEntry; index: number } | null>(null);

  useEffect(() => {
    let loaded: TimeEntry[] = [];
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) loaded = saved.filter((entry): entry is TimeEntry =>
        Boolean(entry && typeof entry.id === "string" && typeof entry.activity === "string"
          && typeof entry.project === "string" && Number.isSafeInteger(entry.seconds) && entry.seconds >= 0
          && typeof entry.endedAt === "string"),
      );
      setEntries(loaded);
    } catch { /* Optional. */ }
    try {
      const saved = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null") as Partial<ActiveTimer> | null;
      if (saved && typeof saved.id === "string" && typeof saved.startedAt === "number"
        && Number.isFinite(saved.startedAt) && typeof saved.activity === "string" && typeof saved.project === "string"
        && !loaded.some(entry => entry.id === saved.id)) {
        const restored = { id: saved.id, startedAt: saved.startedAt, activity: saved.activity, project: saved.project };
        setTimer(restored);
        setActivity(restored.activity);
        setProject(restored.project);
        setElapsed(elapsedAt(restored.startedAt, Date.now()));
      }
    } catch { /* Optional. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    let id: number;
    const update = () => {
      window.clearTimeout(id);
      const now = Date.now();
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      if (timer) {
        setElapsed(elapsedAt(timer.startedAt, now));
        setTodayTimerSeconds(Math.max(0, Math.floor((now - Math.max(timer.startedAt, midnight.getTime())) / 1000)));
      }
      setTodayKey(localDay(new Date(now)));
      // A stopped timer still needs to refresh the date. Schedule local
      // midnight rather than polling all day or assuming every day is 24 hours.
      const nextMidnight = new Date(midnight);
      nextMidnight.setDate(nextMidnight.getDate() + 1);
      id = window.setTimeout(update, timer ? 250 : Math.max(1, nextMidnight.getTime() - now));
    };
    id = window.setTimeout(update, 0);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [timer]);

  const saveEntries = (next: TimeEntry[]) => {
    setEntries(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Optional. */ }
  };

  const updateLabel = (key: "activity" | "project", value: string) => {
    (key === "activity" ? setActivity : setProject)(value);
    if (!timer) return;
    const next = { ...timer, [key]: value };
    try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(next)); } catch { /* Optional. */ }
    setTimer(next);
  };

  const toggle = () => {
    if (!timer) {
      const next = { id: crypto.randomUUID(), startedAt: Date.now(), activity, project };
      try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(next)); } catch { /* Optional. */ }
      setElapsed(0);
      setTimer(next);
      return;
    }
    const now = Date.now();
    const seconds = elapsedAt(timer.startedAt, now);
    if (seconds && !entries.some(entry => entry.id === timer.id)) {
      saveEntries([
        { id: timer.id, activity: timer.activity.trim() || "Untitled activity", project: timer.project.trim() || "General", seconds, endedAt: new Date(now).toISOString() },
        ...entries,
      ]);
    }
    try { localStorage.removeItem(ACTIVE_KEY); } catch { /* Optional. */ }
    setTimer(null);
    setElapsed(0);
    setTodayTimerSeconds(0);
  };

  const totalSec = entries.reduce((sum, e) => sum + e.seconds, 0);
  const todaySec = entries.reduce((sum, entry) => sum + secondsOnLocalDay(entry, new Date(`${todayKey}T12:00:00`)), 0) + todayTimerSeconds;

  const downloadCsv = () => {
    const rows = [
      ["Activity", "Project", "Started at", "Ended at", "Duration seconds"],
      ...entries.map((entry) => {
        const endedTimestamp = Date.parse(entry.endedAt);
        const startedAt = Number.isFinite(endedTimestamp) ? new Date(endedTimestamp - entry.seconds * 1000).toISOString() : "";
        return [entry.activity, entry.project, startedAt, entry.endedAt, String(entry.seconds)];
      }),
    ];
    const csv = rows.map((row) => row.map((value, index) => index === 4 ? value : csvCell(value)).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `lycium-time-log-${todayKey}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Activity</span><input disabled={!ready} value={activity} onChange={(e) => updateLabel("activity", e.target.value)} placeholder="What are you working on?" /></label>
        <label className="utility-chem-field"><span>Project</span><input disabled={!ready} value={project} onChange={(e) => updateLabel("project", e.target.value)} placeholder="Course or project" /></label>
      </div>

      <div className={`time-tracker-session${timer ? " is-running" : ""}`}>
        <div className="time-tracker-clock-heading"><span>{timer ? "Tracking now" : "Ready to track"}</span>{timer && <span className="time-tracker-live-dot" aria-hidden="true" />}</div>
        <output className="time-tracker-clock" aria-label={`Elapsed time ${fmtDuration(elapsed)}`}>{fmtDuration(elapsed)}</output>
        {timer && <p>{timer.activity.trim() || "Untitled activity"} · {timer.project.trim() || "General"}</p>}
        <button type="button" className="utility-primary-button" disabled={!ready} onClick={toggle}>
          {timer ? <><Square size={14} /> Stop &amp; Log</> : <><Play size={14} fill="currentColor" /> Start</>}
        </button>
      </div>

      <div className="time-tracker-summary">
        <div><span>Today</span><strong>{fmtDuration(todaySec)}</strong></div>
        <div><span>All time</span><strong>{fmtDuration(totalSec)}</strong></div>
        <div><span>Sessions</span><strong>{entries.length}</strong></div>
      </div>

      {deleted && <div className="utility-row-actions"><span role="status">Session deleted.</span><button className="utility-chip" type="button" onClick={() => { const next = [...entries]; next.splice(deleted.index, 0, deleted.entry); saveEntries(next); setDeleted(null); }}>Undo deletion</button></div>}
      {entries.length > 0 && (
        <section className="time-tracker-history" aria-label="Recent time entries">
          <header><h3>{showAll ? "All sessions" : "Recent sessions"}</h3><button type="button" className="time-tracker-export" onClick={downloadCsv}><Download size={14} /> Export CSV</button></header>
          {(showAll ? entries : entries.slice(0, 15)).map((e) => (
            <div key={e.id} className="time-tracker-entry">
              <div><strong>{e.activity}</strong><span>{e.project} · {formatEndedAt(e.endedAt)}</span></div>
              <strong className="time-tracker-entry-duration">{fmtDuration(e.seconds)}</strong>
              <div className="time-entry-actions"><button type="button" className="utility-chip" aria-label={`Edit ${e.activity}`} onClick={() => { setEditing({ ...e }); setEditSeconds(String(e.seconds)); }}><Pencil size={12}/></button>
              <button type="button" className="utility-chip" aria-label={`Delete ${e.activity}`} onClick={() => { setDeleted({ entry: e, index: entries.indexOf(e) }); saveEntries(entries.filter(item => item.id !== e.id)); if (editing?.id === e.id) setEditing(null); }}>
                  <Trash2 size={12} />
              </button></div>
              {editing?.id === e.id && <form className="study-tracker-edit" onSubmit={event => {
                event.preventDefault();
                const next = editTimeEntry(entries, e.id, { activity: editing.activity, project: editing.project, seconds: Number(editSeconds) });
                if (next !== entries) { saveEntries(next); setEditing(null); }
              }}>
                <label>Activity<input value={editing.activity} onChange={event => setEditing({ ...editing, activity: event.target.value })} required maxLength={100}/></label>
                <label>Project<input value={editing.project} onChange={event => setEditing({ ...editing, project: event.target.value })} required maxLength={100}/></label>
                <label>Duration in seconds<input type="number" min="1" max="31536000" step="1" value={editSeconds} onChange={event => setEditSeconds(event.target.value)} required/></label>
                <div><button type="submit">Save session</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div>
              </form>}
            </div>
          ))}
          {entries.length > 15 && <button className="utility-chip" type="button" onClick={() => setShowAll(current => !current)}>{showAll ? "Show recent 15" : `Show all ${entries.length} sessions`}</button>}
        </section>
      )}
    </div>
  );
}
