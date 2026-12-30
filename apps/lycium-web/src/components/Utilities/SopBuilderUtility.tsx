"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import { restoreBusinessRecord } from "./dec30BusinessModel";

type SopStep = { id: string; text: string; done: boolean };
type Sop = { title: string; owner: string; steps: SopStep[] };
const STORAGE_KEY = "lycium_sop_builder_v1";
const INITIAL: Sop = { title: "Weekly Release Checklist", owner: "Engineering", steps: [
  { id: "1", text: "Run TypeScript & unit tests", done: false }, { id: "2", text: "Verify production build", done: false },
] };

export function SopBuilderUtility() {
  const [sop, setSop] = useState(INITIAL);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [removed, setRemoved] = useState<{ item: SopStep; index: number } | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<Sop> | null;
      if (saved && typeof saved.title === "string" && typeof saved.owner === "string" && Array.isArray(saved.steps)) {
        setSop({ title: saved.title, owner: saved.owner, steps: saved.steps.filter(s => s && typeof s.id === "string" && typeof s.text === "string" && typeof s.done === "boolean") });
      }
    } catch { /* Optional local storage. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sop)); } catch { /* Optional storage. */ } } }, [sop, loaded]);
  const updateStep = (id: string, patch: Partial<SopStep>) => setSop(old => ({ ...old, steps: old.steps.map(step => step.id === id ? { ...step, ...patch } : step) }));
  const move = (index: number, delta: number) => setSop(old => {
    const next = index + delta;
    if (next < 0 || next >= old.steps.length) return old;
    const steps = [...old.steps]; [steps[index], steps[next]] = [steps[next]!, steps[index]!]; return { ...old, steps };
  });
  const add = (event: React.FormEvent) => {
    event.preventDefault(); if (!draft.trim()) return;
    setSop(old => ({ ...old, steps: [...old.steps, { id: crypto.randomUUID(), text: draft.trim(), done: false }] })); setDraft("");
  };
  const markdown = `# ${sop.title}\n**Owner:** ${sop.owner}\n\n${sop.steps.map((step, index) => `${index + 1}. [${step.done ? "x" : " "}] ${step.text}`).join("\n")}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(markdown); setStatus("Markdown copied."); }
    catch { setStatus("Clipboard unavailable."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "procedure.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const done = sop.steps.filter(step => step.done).length;
  return <section className="utility-chemistry" inert={!loaded}>
    <div className="utility-list-card grid gap-3 sm:grid-cols-2">
      <label className="utility-chem-field"><span>SOP title</span><input value={sop.title} onChange={e => setSop(old => ({ ...old, title: e.target.value }))}/></label>
      <label className="utility-chem-field"><span>Owner</span><input value={sop.owner} onChange={e => setSop(old => ({ ...old, owner: e.target.value }))}/></label>
    </div>
    <form className="utility-row-actions" onSubmit={add}>
      <label className="utility-chem-field flex-1"><span>New procedure step</span><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add a step" required/></label>
      <button className="utility-primary-button" disabled={!draft.trim()}><Plus size={14}/> Add step</button>
    </form>
    <div className="utility-list-card grid gap-3">
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>Procedure · {done}/{sop.steps.length} complete</strong><button type="button" className="utility-chip" onClick={copy}><Copy size={14}/> Copy Markdown</button><button type="button" className="utility-chip" onClick={download}><Download size={14}/> Download Markdown</button><button type="button" className="utility-chip" disabled={!done} onClick={() => setSop(old => ({ ...old, steps: old.steps.map(step => ({ ...step, done: false })) }))}>Reset completion</button></div>
      {removed && <button type="button" className="utility-chip" onClick={() => { setSop(old => ({ ...old, steps: restoreBusinessRecord(old.steps, removed) })); setRemoved(null); }}>Undo removed step</button>}
      <progress aria-label="Procedure completion" value={done} max={sop.steps.length || 1}/>
      <ol className="grid gap-2">{sop.steps.map((step, index) => <li key={step.id} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_auto]">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={step.done} onChange={e => updateStep(step.id, { done: e.target.checked })}/><span>{index + 1}.</span></label>
        <input aria-label={`Edit step ${index + 1}`} value={step.text} onChange={e => updateStep(step.id, { text: e.target.value })}/>
        <div className="utility-chip-row">
          <button type="button" className="utility-chip" disabled={!index} aria-label={`Move step ${index + 1} up`} onClick={() => move(index, -1)}><ArrowUp size={14}/></button>
          <button type="button" className="utility-chip" disabled={index === sop.steps.length - 1} aria-label={`Move step ${index + 1} down`} onClick={() => move(index, 1)}><ArrowDown size={14}/></button>
          <button type="button" className="utility-chip" aria-label={`Remove step ${index + 1}`} onClick={() => { setRemoved({ item: step, index }); setSop(old => ({ ...old, steps: old.steps.filter(s => s.id !== step.id) })); }}><Trash2 size={14}/></button>
        </div>
      </li>)}</ol>
      {status && <small role="status">{status}</small>}
    </div>
    <small>Procedure changes are saved on this device.</small>
  </section>;
}
