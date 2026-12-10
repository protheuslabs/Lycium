"use client";

import { useEffect, useState } from "react";
import { Play, Square, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type TimeEntry = { id: string; activity: string; project: string; seconds: number; endedAt: string };
const STORAGE_KEY = "lycium-time-tracker-v1";

function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TimeTrackerUtility() {
  const [activity, setActivity] = useState("");
  const [project, setProject] = useState("Study");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [entries, setEntries] = useState<TimeEntry[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setEntries(JSON.parse(raw) as TimeEntry[]);
    } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch { /* Optional */ }
  }, [entries]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const toggle = () => {
    if (!running) {
      setElapsed(0);
      setRunning(true);
      return;
    }
    setRunning(false);
    if (elapsed > 0) {
      setEntries((curr) => [
        { id: `tt-${Date.now()}`, activity: activity.trim() || "Untitled activity", project: project.trim() || "General", seconds: elapsed, endedAt: new Date().toISOString() },
        ...curr,
      ]);
      setElapsed(0);
    }
  };

  const totalSec = entries.reduce((sum, e) => sum + e.seconds, 0);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Activity</span><input value={activity} onChange={(e) => setActivity(e.target.value)} placeholder="What are you working on?" /></label>
        <label className="utility-chem-field"><span>Project</span><input value={project} onChange={(e) => setProject(e.target.value)} placeholder="Course or project" /></label>
      </div>

      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
        <strong style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "1.35rem" }}>{fmtDuration(elapsed)}</strong>
        <button type="button" className="utility-primary-button" onClick={toggle}>
          {running ? <><Square size={14} /> Stop &amp; Log</> : <><Play size={14} fill="currentColor" /> Start</>}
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
                <button type="button" className="utility-chip" aria-label={`Delete ${e.activity}`} onClick={() => setEntries((curr) => curr.filter((i) => i.id !== e.id))}>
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
