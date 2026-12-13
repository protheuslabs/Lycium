"use client";

import { useEffect, useState } from "react";
import { Play, Square, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type TimeEntry = { id: string; activity: string; project: string; seconds: number; endedAt: string };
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

export function TimeTrackerUtility() {
  const [activity, setActivity] = useState("");
  const [project, setProject] = useState("Study");
  const [timer, setTimer] = useState<ActiveTimer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [ready, setReady] = useState(false);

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
    if (!timer) return;
    const update = () => setElapsed(elapsedAt(timer.startedAt, Date.now()));
    const id = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", update);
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
  };

  const totalSec = entries.reduce((sum, e) => sum + e.seconds, 0);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Activity</span><input disabled={!ready} value={activity} onChange={(e) => updateLabel("activity", e.target.value)} placeholder="What are you working on?" /></label>
        <label className="utility-chem-field"><span>Project</span><input disabled={!ready} value={project} onChange={(e) => updateLabel("project", e.target.value)} placeholder="Course or project" /></label>
      </div>

      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
        <strong style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "1.35rem" }}>{fmtDuration(elapsed)}</strong>
        <button type="button" className="utility-primary-button" disabled={!ready} onClick={toggle}>
          {timer ? <><Square size={14} /> Stop &amp; Log</> : <><Play size={14} fill="currentColor" /> Start</>}
        </button>
      </div>

      <div className="utility-data-results">
        <div><span>Total logged</span><strong>{fmtDuration(totalSec)} ({entries.length} entries)</strong></div>
      </div>

      {entries.length > 0 && (
        <div className="utility-list-card">
          {entries.slice(0, 15).map((e) => (
            <div key={e.id} className="utility-list-row">
              <span><strong>{e.activity}</strong> · {e.project}</span>
              <div className="utility-row-actions">
                <small>{fmtDuration(e.seconds)}</small>
                <button type="button" className="utility-chip" aria-label={`Delete ${e.activity}`} onClick={() => saveEntries(entries.filter(item => item.id !== e.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
