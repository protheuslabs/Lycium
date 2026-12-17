"use client";

import { useEffect, useState } from "react";
import writing from "../../../../../assessment-bank/v1/writing/act-v1.json";
import { ArrowLeft } from "lucide-react";

type Draft = { startedAt: number; response: string; submittedAt?: number };
type WritingState = { selected: string; drafts: Record<string, Draft> };

const legacyPrompt = {
  id: "legacy-garden", prompt: "Some communities are considering using vacant public spaces for shared gardens. Write an essay in which you explain your position on whether a community garden is a worthwhile use of public space. Support your position with reasons and examples, and address a different perspective.",
  rubric: writing.prompts[0]!.rubric,
};

export default function ActWritingPractice({ storageKey, legacyStorageKey, onBack }: { storageKey: string; legacyStorageKey: string; onBack: () => void }) {
  const [state, setState] = useState<WritingState>({ selected: writing.prompts[0]!.id, drafts: {} });
  const [hasLegacy, setHasLegacy] = useState(false);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as WritingState | null;
      const legacy = JSON.parse(localStorage.getItem(legacyStorageKey) ?? "null") as { response?: string; submittedAt?: string } | null;
      if (legacy?.response) setHasLegacy(true);
      if (saved && (writing.prompts.some(prompt => prompt.id === saved.selected) || saved.selected === legacyPrompt.id) && saved.drafts) setState(saved);
      else if (legacy?.response) {
        const submittedAt = Date.parse(legacy.submittedAt ?? "");
        const timestamp = Number.isFinite(submittedAt) ? submittedAt : Date.now();
        setState({ selected: legacyPrompt.id, drafts: { [legacyPrompt.id]: { startedAt: timestamp, submittedAt: timestamp, response: legacy.response } } });
      }
    } catch { /* An unreadable draft can be discarded. */ }
    setReady(true);
  }, [storageKey, legacyStorageKey]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Storage may be unavailable. */ }
  }, [ready, state, storageKey]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const prompt = writing.prompts.find(item => item.id === state.selected) ?? legacyPrompt;
  const draft = state.drafts[prompt.id];
  const remaining = draft ? Math.max(0, Math.ceil((draft.startedAt + writing.durationSeconds * 1000 - now) / 1000)) : writing.durationSeconds;
  const finished = Boolean(draft?.submittedAt || (draft && remaining === 0));
  const updateDraft = (next: Draft) => setState(current => ({ ...current, drafts: { ...current.drafts, [prompt.id]: next } }));
  useEffect(() => {
    if (draft && remaining === 0 && !draft.submittedAt) {
      setState(current => ({ ...current, drafts: { ...current.drafts, [prompt.id]: { ...draft, submittedAt: draft.startedAt + writing.durationSeconds * 1000 } } }));
    }
  }, [draft, remaining, prompt.id]);
  return <div className="exam-prep-session">
    <div className="exam-prep-session-toolbar"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Assessment Library</button><span>ACT Writing · Optional · 40 minutes</span></div>
    <h3>Essay practice</h3>
    <label className="exam-prep-numeric"><span>Writing prompt</span><select value={state.selected} onChange={event => setState(current => ({ ...current, selected: event.target.value }))}>
      {hasLegacy && <option value={legacyPrompt.id}>Previous garden essay</option>}
      {writing.prompts.map((item, index) => <option key={item.id} value={item.id}>Prompt {index + 1} · {item.prompt.split(".")[0]}</option>)}
    </select></label>
    <article className="exam-prep-question">
      <strong>Prompt</strong><p className="exam-prep-prompt">{prompt.prompt}</p>
      {!draft ? <button className="exam-prep-submit" type="button" disabled={!ready} onClick={() => { const startedAt = Date.now(); setNow(startedAt); updateDraft({ startedAt, response: "" }); }}>Start timed essay</button> : <>
        <p role="timer">Time remaining {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</p>
        <label className="exam-prep-numeric"><span>Your essay</span><textarea rows={14} disabled={finished} value={draft.response} onChange={event => { const time = Date.now(); setNow(time); if (time < draft.startedAt + writing.durationSeconds * 1000) updateDraft({ ...draft, response: event.target.value }); }}/></label>
        {!finished ? <button className="exam-prep-submit" type="button" onClick={() => updateDraft({ ...draft, submittedAt: Date.now() })}>Submit essay and review rubric</button> :
          <div className="exam-prep-explanation"><strong>Self-review rubric</strong><ul>{prompt.rubric.map(item => <li key={item}>{item}</li>)}</ul><p>Formative self-review only. Lycium does not assign an official ACT score.</p></div>}
      </>}
    </article>
    <p className="exam-prep-feedback">Drafts and results are saved on this device. Timing continues when you leave.</p>
  </div>;
}
