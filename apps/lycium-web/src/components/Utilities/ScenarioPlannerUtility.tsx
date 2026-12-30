"use client";

import { useEffect, useState } from "react";
import { Copy, Download, Plus, Trash2 } from "lucide-react";
import { weightedScenarioOutcome, scenarioRisk } from "./scenarioPlannerModel";
import "./studentUtilities.css";
import { downloadText } from "../Flashcards/flashcardImport";

type Scenario = { id: string; name: string; probability: string; outcome: string; notes: string };
const INITIAL: Scenario[] = [
  { id: "best", name: "Best Case", probability: "25", outcome: "120000", notes: "Strong adoption & low churn" },
  { id: "base", name: "Base Case", probability: "55", outcome: "75000", notes: "Steady organic growth" },
  { id: "worst", name: "Worst Case", probability: "20", outcome: "30000", notes: "Slow market uptake" },
];

export function ScenarioPlannerUtility() {
  const [scenarios, setScenarios] = useState(INITIAL);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem("lycium-scenarios-v1") || "null");
      if (Array.isArray(stored) && stored.every(s => s && ["id", "name", "probability", "outcome", "notes"].every(key => typeof s[key] === "string")) && new Set(stored.map(s => s.id)).size === stored.length) setScenarios(stored);
    } catch { /* optional storage */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem("lycium-scenarios-v1", JSON.stringify(scenarios)); } catch { /* optional storage */ } }, [ready, scenarios]);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const valid = scenarios.every(s => s.probability.trim() && s.outcome.trim());
  const result = valid ? weightedScenarioOutcome(scenarios.map(s => ({ probability: Number(s.probability), outcome: Number(s.outcome) }))) : null;
  const risk = result ? scenarioRisk(scenarios.map(s => ({ probability: Number(s.probability), outcome: Number(s.outcome) }))) : null;
  const update = (id: string, patch: Partial<Scenario>) => setScenarios(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
  const summary = scenarios.map(s => `${s.name}: ${s.probability}% · ${s.outcome}\n${s.notes}`).join("\n\n") + (result && risk ? `\n\nWeighted outcome: ${result.expected}\nTotal weight: ${result.total}% (normalized for estimate)\nPossible range: ${risk.minimum} to ${risk.maximum}\nProbability of loss: ${risk.lossProbability.toFixed(1)}%` : "\n\nEstimate unavailable: enter valid weights and outcomes.");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true); setCopyError(""); window.setTimeout(() => setCopied(false), 1500);
    } catch { setCopyError("Clipboard unavailable in this browser."); }
  };
  return <section className="utility-chemistry">
    <div className="utility-list-card">
      <small>Probability-weighted outcome</small>
      <strong className="text-2xl">{result ? result.expected.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—"}</strong>
      <p role="status">{result ? `Total weight: ${result.total}%. ${result.total === 100 ? "Weights sum to 100%." : "Weights are normalized for the estimate."}` : "Enter valid weights and outcomes with at least one positive weight."}</p>
      {risk && <p>Possible outcome range: {risk.minimum.toLocaleString("en-US")} to {risk.maximum.toLocaleString("en-US")} · Probability of loss: {risk.lossProbability.toFixed(1)}%</p>}
    </div>
    <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
      <button type="button" className="utility-chip" onClick={() => setScenarios(items => [...items, { id: crypto.randomUUID(), name: `Scenario ${items.length + 1}`, probability: "0", outcome: "0", notes: "" }])}><Plus size={14}/> Add scenario</button>
      <button type="button" className="utility-chip" disabled={!scenarios.length} onClick={copy}><Copy size={14}/> {copied ? "Copied" : "Copy summary"}</button>
      <button type="button" className="utility-chip" disabled={!scenarios.length} onClick={() => downloadText(summary, "scenario-summary.txt", "text/plain;charset=utf-8")}><Download size={14}/> Download summary</button>
    </div>
    {copyError && <p role="alert">{copyError}</p>}
    <div className="grid gap-3 md:grid-cols-2">{scenarios.map(s => <article key={s.id} className="utility-list-card grid gap-3">
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>{s.name || "Untitled scenario"}</strong><button className="utility-chip" type="button" aria-label={`Remove ${s.name}`} onClick={() => setScenarios(items => items.filter(item => item.id !== s.id))}><Trash2 size={14}/></button></div>
      <label className="utility-chem-field"><span>Scenario name</span><input value={s.name} onChange={e => update(s.id, { name: e.target.value })}/></label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="utility-chem-field"><span>Probability (%)</span><input type="number" min={0} max={100} step="any" value={s.probability} onChange={e => update(s.id, { probability: e.target.value })}/></label>
        <label className="utility-chem-field"><span>Outcome</span><input type="number" step="any" value={s.outcome} onChange={e => update(s.id, { outcome: e.target.value })}/></label>
      </div>
      <label className="utility-chem-field"><span>Assumptions</span><textarea rows={2} value={s.notes} onChange={e => update(s.id, { notes: e.target.value })}/></label>
    </article>)}</div>
  </section>;
}
