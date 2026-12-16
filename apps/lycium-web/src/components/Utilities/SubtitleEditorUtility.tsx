"use client";

import React, { useState } from "react";
import "./subtitleEditorRefinements.css";

interface Cue {
  id: string;
  start: string;
  end: string;
  text: string;
}

function timestampMs(value: string): number | null {
  const match = value.trim().match(/^(\d{2,}):(\d{2}):(\d{2}),(\d{3})$/);
  if (!match) return null;
  const [, hours, minutes, seconds, millis] = match;
  if (Number(minutes) > 59 || Number(seconds) > 59) return null;
  return Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1_000 + Number(millis);
}

export function SubtitleEditorUtility() {
  const [cues, setCues] = useState<Cue[]>([
    { id: "1", start: "00:00:01,000", end: "00:00:04,000", text: "Welcome to this lecture." },
    { id: "2", start: "00:00:04,500", end: "00:00:08,000", text: "Today we cover the fundamentals." },
  ]);
  const [start, setStart] = useState("00:00:08,500");
  const [end, setEnd] = useState("00:00:12,000");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const addCue = (e: React.FormEvent) => {
    e.preventDefault();
    const startMs = timestampMs(start);
    const endMs = timestampMs(end);
    if (!text.trim()) { setError("Enter subtitle text before adding a cue."); return; }
    if (startMs === null || endMs === null) { setError("Use timestamps in HH:MM:SS,mmm format."); return; }
    if (endMs <= startMs) { setError("The end time must be later than the start time."); return; }
    setCues((prev) => [...prev, { id: crypto.randomUUID(), start, end, text: text.trim() }]);
    setError("");
    setText("");
  };

  const orderedCues = [...cues].sort((a, b) => (timestampMs(a.start) ?? 0) - (timestampMs(b.start) ?? 0));
  const downloadSrt = () => {
    const srt = orderedCues.map((c, i) => `${i + 1}\n${c.start} --> ${c.end}\n${c.text}\n`).join("\n");
    const blob = new Blob([srt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subtitles.srt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="subtitle-editor">
      <form onSubmit={addCue} className="subtitle-editor-form">
        <input aria-label="Cue start time" type="text" value={start} onChange={(e) => setStart(e.target.value)} placeholder="00:00:00,000" />
        <input aria-label="Cue end time" type="text" value={end} onChange={(e) => setEnd(e.target.value)} placeholder="00:00:03,000" />
        <input aria-label="Subtitle text" type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Subtitle text..." />
        <button type="submit">Add cue</button>
      </form>
      {error && <p className="subtitle-editor-error" role="alert">{error}</p>}

      <div className="subtitle-editor-list">
        {orderedCues.map((c, idx) => (
          <article key={c.id} className="subtitle-editor-cue">
            <div>
              <div className="font-mono text-xs text-slate-500">#{idx + 1} · {c.start} → {c.end}</div>
              <div className="mt-0.5">{c.text}</div>
            </div>
            <button type="button" onClick={() => setCues((prev) => prev.filter((x) => x.id !== c.id))} className="text-xs text-slate-400 hover:text-rose-500">×</button>
          </article>
        ))}
      </div>

      <button type="button" onClick={downloadSrt} disabled={!orderedCues.length} className="subtitle-editor-export">
        Download .SRT
      </button>
    </div>
  );
}
