"use client";

import React, { useState } from "react";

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

  const addCue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setCues((prev) => [...prev, { id: crypto.randomUUID(), start, end, text: text.trim() }]);
    setText("");
  };

  const downloadSrt = () => {
    const srt = cues.map((c, i) => `${i + 1}\n${c.start} --> ${c.end}\n${c.text}\n`).join("\n");
    const blob = new Blob([srt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subtitles.srt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={addCue} className="grid gap-2 sm:grid-cols-4">
        <input type="text" value={start} onChange={(e) => setStart(e.target.value)} placeholder="00:00:00,000" className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" />
        <input type="text" value={end} onChange={(e) => setEnd(e.target.value)} placeholder="00:00:03,000" className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" />
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Subtitle text..." className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Add Cue</button>
      </form>

      <div className="space-y-2">
        {cues.map((c, idx) => (
          <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="font-mono text-xs text-slate-500">#{idx + 1} · {c.start} → {c.end}</div>
              <div className="mt-0.5">{c.text}</div>
            </div>
            <button type="button" onClick={() => setCues((prev) => prev.filter((x) => x.id !== c.id))} className="text-xs text-slate-400 hover:text-rose-500">×</button>
          </div>
        ))}
      </div>

      <button type="button" onClick={downloadSrt} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-slate-700">
        Download .SRT
      </button>
    </div>
  );
}
