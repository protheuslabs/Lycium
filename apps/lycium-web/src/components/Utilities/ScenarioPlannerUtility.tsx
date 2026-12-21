"use client";

import { useState } from "react";
import { Copy, CopyPlus, Plus, Trash2 } from "lucide-react";
import { weightedScenarioOutcome } from "./scenarioPlannerModel";
import "./studentUtilities.css";

type Scenario = { id: string; name: string; probability: string; outcome: string; notes: string };
const INITIAL: Scenario[] = [
  { id: "best", name: "Best Case", probability: "25", outcome: "120000", notes: "Strong adoption & low churn" },
  { id: "base", name: "Base Case", probability: "55", outcome: "75000", notes: "Steady organic growth" },
  { id: "worst", name: "Worst Case", probability: "20", outcome: "30000", notes: "Slow market uptake" },
];

export function ScenarioPlannerUtility() {
  const [scenarios, setScenarios] = useState(INITIAL);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const valid = scenarios.every(s => s.probability.trim() && s.outcome.trim());
  const result = valid ? weightedScenarioOutcome(scenarios.map(s => ({ probability: Number(s.probability), outcome: Number(s.outcome) }))) : null;
  const update = (id: string, patch: Partial<Scenario>) => setScenarios(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(scenarios.map(s => `${s.name}: ${s.probability}% · ${s.outcome}\n${s.notes}`).join("\n\n") + (result ? `\n\nWeighted outcome: ${result.expected}` : ""));
      setCopied(true); setCopyError(""); window.setTimeout(() => setCopied(false), 1500);
    } catch { setCopyError("Clipboard unavailable in this browser."); }
  };
  return <section className="utility-chemistry scenario-planner-workspace">
    <div className="utility-list-card">
      <small>Probability-weighted outcome</small>
      <strong className="text-2xl">{result ? result.expected.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—"}</strong>
      <p role="status">{result ? `Total weight: ${result.total}%. ${result.total === 100 ? "Weights sum to 100%." : "Weights are normalized for the estimate."}` : "Enter valid weights and outcomes with at least one positive weight."}</p>
    </div>
    <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
      <button type="button" className="utility-chip" onClick={() => setScenarios(items => [...items, { id: crypto.randomUUID(), name: `Scenario ${items.length + 1}`, probability: "0", outcome: "0", notes: "" }])}><Plus size={14}/> Add scenario</button>
      <button type="button" className="utility-chip" disabled={!scenarios.length} onClick={copy}><Copy size={14}/> {copied ? "Copied" : "Copy summary"}</button>
    </div>
    {copyError && <p role="alert">{copyError}</p>}
    <div className="scenario-planner-cards">{scenarios.map(s => <article key={s.id} className="utility-list-card scenario-planner-card">
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>{s.name || "Untitled scenario"}</strong><div className="utility-chip-row"><button className="utility-chip" type="button" aria-label={`Duplicate ${s.name || "scenario"}`} onClick={() => setScenarios(items => { const index = items.findIndex(item => item.id === s.id); const copy = { ...s, id: crypto.randomUUID(), name: `${s.name || "Scenario"} copy` }; return [...items.slice(0, index + 1), copy, ...items.slice(index + 1)]; })}><CopyPlus size={14}/><span>Duplicate</span></button><button className="utility-chip" type="button" aria-label={`Remove ${s.name}`} onClick={() => setScenarios(items => items.filter(item => item.id !== s.id))}><Trash2 size={14}/></button></div></div>
      <label className="utility-chem-field"><span>Scenario name</span><input value={s.name} onChange={e => update(s.id, { name: e.target.value })}/></label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="utility-chem-field"><span>Probability (%)</span><input type="number" min={0} max={100} step="any" value={s.probability} onChange={e => update(s.id, { probability: e.target.value })}/></label>
        <label className="utility-chem-field"><span>Outcome</span><input type="number" step="any" value={s.outcome} onChange={e => update(s.id, { outcome: e.target.value })}/></label>
      </div>
      <label className="utility-chem-field"><span>Assumptions</span><textarea rows={2} value={s.notes} onChange={e => update(s.id, { notes: e.target.value })}/></label>
      <div className="scenario-contribution"><span>Weighted contribution</span><strong>{result ? (s.probability.trim() && Number.isFinite(Number(s.outcome)) ? (Number(s.probability) / result.total * Number(s.outcome)).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—") : "—"}</strong><progress aria-label={`${s.name || "Scenario"} probability`} max="100" value={Math.min(100, Math.max(0, Number(s.probability) || 0))}/></div>
    </article>)}</div>
  </section>;
}
