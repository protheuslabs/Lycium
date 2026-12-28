"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { decodeSubRip, formatSubtitleTime, makeSubtitleCue, writeSubRip, type SubtitleCue } from "./subtitleEditorModel";
import "./subtitleEditorRefinements.css";

type Entry = SubtitleCue & { id: string };
const empty = { start: "00:00:00,000", end: "00:00:03,000", text: "" };

export function SubtitleEditorUtility() {
  const [cues, setCues] = useState<Entry[]>([]);
  const [draft, setDraft] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const [importing, setImporting] = useState(false);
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

  async function openFile(event: ChangeEvent<HTMLInputElement>, replace = false) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || importing) return;
    setImporting(true);
    setMessage(""); setError("");
    try {
      if (file.size > 2_000_000) throw new Error("Choose an SRT file smaller than 2 MB.");
      const imported = decodeSubRip(await file.arrayBuffer()).map(cue => ({ ...cue, id: crypto.randomUUID() }));
      if (replace && !window.confirm("Replace all current cues and discard any unsaved cue edit?")) return;
      setCues(current => replace ? imported : [...current, ...imported]);
      if (replace) {
        setDraft(empty);
        setEditing(null);
      }
      setMessage(`Imported ${imported.length} ${imported.length === 1 ? "cue" : "cues"}.`);
    } catch (e) { setError((e as Error).message); }
    finally { setImporting(false); }
  }

  const hasPendingCue = Boolean(editing) || draft.text !== empty.text || draft.start !== empty.start || draft.end !== empty.end;

  function download() {
    const url = URL.createObjectURL(new Blob([writeSubRip(cues)], { type: "application/x-subrip;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "subtitles.srt"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  return <section aria-label="Subtitle Editor workspace" className="subtitle-workspace">
    <p>Write or revise SubRip subtitles. Files are processed in this browser. Import UTF-8 SRT files. Download your work before leaving.</p>
    <div className="subtitle-grid">
      <label className="subtitle-field"><span>Import .SRT (adds cues)</span><input type="file" accept=".srt,application/x-subrip" disabled={!ready || importing} onChange={event => void openFile(event)} /></label>
      <button type="button" className="subtitle-primary" onClick={download} disabled={!cues.length || hasPendingCue}>Download .SRT</button>
    </div>
    {cues.length > 0 && <label className="subtitle-field"><span>Replace cues from .SRT</span><input type="file" accept=".srt,application/x-subrip" disabled={!ready || importing} onChange={event => void openFile(event, true)} /></label>}
    {hasPendingCue && <p>Save or discard the current cue before downloading.</p>}
    <form aria-label={editing ? "Edit subtitle cue" : "Add subtitle cue"} onSubmit={submit} className="subtitle-form">
      <h2>{editing ? "Edit cue" : "Add a cue"}</h2>
      <div className="subtitle-grid">
        <label className="subtitle-field"><span>Start time</span><input value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} /></label>
        <label className="subtitle-field"><span>End time</span><input value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} /></label>
      </div>
      <label className="subtitle-field"><span>Subtitle text</span><textarea ref={input} rows={3} value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} /></label>
      <div className="subtitle-actions">
        <button type="submit" disabled={!ready} className="subtitle-primary">{editing ? "Save cue" : "Add cue"}</button>
        {hasPendingCue && <button type="button" className="subtitle-chip" onClick={() => { setEditing(null); setDraft(empty); setError(""); setMessage(""); }}>{editing ? "Cancel edit" : "Discard draft"}</button>}
      </div>
    </form>
    {error && <div role="alert" className="subtitle-error">{error}</div>}
    {message && <p role="status">{message}</p>}
    <h2>{cues.length} {cues.length === 1 ? "cue" : "cues"}</h2>
    {!cues.length && <p>No cues yet. Import an SRT file or add your first cue.</p>}
    <ol className="subtitle-list" aria-label="Subtitle cues">
      {[...cues].sort((a, b) => a.start - b.start).map((cue, i) => <li key={cue.id} className="subtitle-row" style={{ flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}><strong>{formatSubtitleTime(cue.start)} → {formatSubtitleTime(cue.end)}</strong><p style={{ whiteSpace: "pre-wrap" }}>{cue.text}</p></div>
        <div className="subtitle-actions">
          <button type="button" className="subtitle-chip" aria-label={`Edit cue ${i + 1}`} disabled={hasPendingCue} onClick={() => { setEditing(cue.id); setError(""); setMessage(""); setDraft({ start: formatSubtitleTime(cue.start), end: formatSubtitleTime(cue.end), text: cue.text }); input.current?.focus(); }}>Edit</button>
          <button type="button" className="subtitle-chip" aria-label={`Remove cue ${i + 1}`} disabled={editing === cue.id} onClick={() => { setCues(current => current.filter(item => item.id !== cue.id)); if (editing === cue.id) { setEditing(null); setDraft(empty); } setMessage("Cue removed."); setError(""); }}>Remove</button>
        </div>
      </li>)}
    </ol>
  </section>;
}
