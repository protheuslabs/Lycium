"use client";

import React, { useState } from "react";
import { parseSrt, subtitleTimestampMs } from "./subtitleEditorModel";
import "./subtitleEditorRefinements.css";

interface Cue {
  id: string;
  start: string;
  end: string;
  text: string;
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
  const [notice, setNotice] = useState("");

  const addCue = (e: React.FormEvent) => {
    e.preventDefault();
    const startMs = subtitleTimestampMs(start);
    const endMs = subtitleTimestampMs(end);
    if (!text.trim()) { setError("Enter subtitle text before adding a cue."); return; }
    if (startMs === null || endMs === null) { setError("Use timestamps in HH:MM:SS,mmm format."); return; }
    if (endMs <= startMs) { setError("The end time must be later than the start time."); return; }
    setCues((prev) => [...prev, { id: crypto.randomUUID(), start, end, text: text.trim() }]);
    setError("");
    setText("");
  };

  const orderedCues = [...cues].sort((a, b) => (subtitleTimestampMs(a.start) ?? 0) - (subtitleTimestampMs(b.start) ?? 0));
  const importSrt = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setNotice("");
    try {
      if (!file.name.toLowerCase().endsWith(".srt") && file.type !== "application/x-subrip" && file.type !== "text/plain") throw new Error("Choose an .srt subtitle file.");
      const imported = parseSrt(await file.text());
      setCues(imported.map((cue) => ({ ...cue, id: crypto.randomUUID() })));
      setNotice(`Imported ${imported.length} cues from ${file.name}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not read this SRT file."); }
  };
  const downloadSrt = () => {
    const srt = orderedCues.map((c, i) => `${i + 1}\n${c.start} --> ${c.end}\n${c.text}\n`).join("\n");
    const blob = new Blob([srt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subtitles.srt";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="subtitle-editor">
      <div className="subtitle-editor-toolbar">
        <div className="subtitle-editor-count" aria-live="polite">{orderedCues.length} {orderedCues.length === 1 ? "cue" : "cues"}</div>
        <label className="subtitle-editor-import"><span>Import .SRT</span><input type="file" accept=".srt,application/x-subrip,text/plain" aria-label="Import SRT file" onChange={(event) => { void importSrt(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
      </div>
      <form onSubmit={addCue} className="subtitle-editor-form">
        <input aria-label="Cue start time" type="text" value={start} onChange={(e) => setStart(e.target.value)} placeholder="00:00:00,000" />
        <input aria-label="Cue end time" type="text" value={end} onChange={(e) => setEnd(e.target.value)} placeholder="00:00:03,000" />
        <input aria-label="Subtitle text" type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Subtitle text..." />
        <button type="submit">Add cue</button>
      </form>
      {error && <p className="subtitle-editor-error" role="alert">{error}</p>}
      {notice && <p className="subtitle-editor-notice" role="status">{notice}</p>}

      <div className="subtitle-editor-list">
        {orderedCues.map((c, idx) => (
          <article key={c.id} className="subtitle-editor-cue">
            <div className="subtitle-editor-cue-main">
              <div className="subtitle-editor-cue-time"><span>#{idx + 1}</span><time>{c.start}</time><span aria-hidden="true">→</span><time>{c.end}</time></div>
              <div className="subtitle-editor-cue-text">{c.text}</div>
            </div>
            <button type="button" aria-label={`Delete cue ${idx + 1}`} onClick={() => setCues((prev) => prev.filter((x) => x.id !== c.id))} className="subtitle-editor-delete">×</button>
          </article>
        ))}
      </div>

      <button type="button" onClick={downloadSrt} disabled={!orderedCues.length} className="subtitle-editor-export">
        Download .SRT
      </button>
    </div>
  );
}
