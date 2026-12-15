"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { formatSubtitleTime, makeSubtitleCue, readSubRip, writeSubRip, type SubtitleCue } from "./subtitleEditorModel";
import "./studentUtilities.css";
import "./subtitleEditor.css";

type Entry = SubtitleCue & { id: string };
const empty = { start: "00:00:00,000", end: "00:00:03,000", text: "" };

export function SubtitleEditorUtility() {
  const [cues, setCues] = useState<Entry[]>([]);
  const [draft, setDraft] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const cue = makeSubtitleCue(draft.start, draft.end, draft.text);
      const id = editing ?? crypto.randomUUID();
      setCues(current => editing ? current.map(item => item.id === id ? { ...cue, id } : item) : [...current, { ...cue, id }]);
      setMessage(editing ? "Cue updated." : "Cue added.");
      setDraft(empty); setEditing(null); setError("");
    } catch (e) { setMessage(""); setError((e as Error).message); }
  }

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setMessage(""); setError("");
    try {
      if (file.size > 2_000_000) throw new Error("Choose an SRT file smaller than 2 MB.");
      const imported = readSubRip(await file.text()).map(cue => ({ ...cue, id: crypto.randomUUID() }));
      setCues(current => [...current, ...imported]);
      setMessage(`Imported ${imported.length} ${imported.length === 1 ? "cue" : "cues"}.`);
    } catch (e) { setError((e as Error).message); }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([writeSubRip(cues)], { type: "application/x-subrip;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "subtitles.srt"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  return <section aria-label="Subtitle Editor workspace" className="utility-chemistry subtitle-workspace">
    <p>Write or revise SubRip subtitles. Files are processed in this browser. Download your work before leaving.</p>
    <div className="utility-subgrid">
      <label className="utility-chem-field"><span>Import .SRT (adds cues)</span><input type="file" accept=".srt,application/x-subrip" disabled={!ready} onChange={openFile} /></label>
      <button type="button" className="utility-primary-button" onClick={download} disabled={!cues.length || Boolean(editing)}>Download .SRT</button>
    </div>
    <form aria-label={editing ? "Edit subtitle cue" : "Add subtitle cue"} onSubmit={submit} className="utility-chemistry">
      <h2>{editing ? "Edit cue" : "Add a cue"}</h2>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Start time</span><input value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} /></label>
        <label className="utility-chem-field"><span>End time</span><input value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} /></label>
      </div>
      <label className="utility-chem-field"><span>Subtitle text</span><textarea ref={input} rows={3} value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} /></label>
      <div className="utility-row-actions">
        <button type="submit" disabled={!ready} className="utility-primary-button">{editing ? "Save cue" : "Add cue"}</button>
        {editing && <button type="button" className="utility-chip" onClick={() => { setEditing(null); setDraft(empty); setError(""); }}>Cancel edit</button>}
      </div>
    </form>
    {error && <div role="alert" className="utility-verdict is-fail">{error}</div>}
    {message && <p role="status">{message}</p>}
    <h2>{cues.length} {cues.length === 1 ? "cue" : "cues"}</h2>
    {!cues.length && <p>No cues yet. Import an SRT file or add your first cue.</p>}
    <ol className="utility-list-card" aria-label="Subtitle cues">
      {[...cues].sort((a, b) => a.start - b.start).map((cue, i) => <li key={cue.id} className="utility-list-row" style={{ flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}><strong>{formatSubtitleTime(cue.start)} → {formatSubtitleTime(cue.end)}</strong><p style={{ whiteSpace: "pre-wrap" }}>{cue.text}</p></div>
        <div className="utility-row-actions">
          <button type="button" className="utility-chip" aria-label={`Edit cue ${i + 1}`} onClick={() => { setEditing(cue.id); setError(""); setMessage(""); setDraft({ start: formatSubtitleTime(cue.start), end: formatSubtitleTime(cue.end), text: cue.text }); input.current?.focus(); }}>Edit</button>
          <button type="button" className="utility-chip" aria-label={`Remove cue ${i + 1}`} onClick={() => { setCues(current => current.filter(item => item.id !== cue.id)); if (editing === cue.id) { setEditing(null); setDraft(empty); } setMessage("Cue removed."); setError(""); }}>Remove</button>
        </div>
      </li>)}
    </ol>
  </section>;
}
