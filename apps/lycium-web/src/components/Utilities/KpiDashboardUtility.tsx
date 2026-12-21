"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type Kpi = { id: string; name: string; current: number; target: number; unit: string; step?: number };
const STORAGE_KEY = "lycium_kpi_dashboard_v1";
const DEFAULTS: Kpi[] = [
  { id: "1", name: "Weekly Study Hours", current: 14, target: 20, unit: "hrs" },
  { id: "2", name: "Practice Problems Solved", current: 42, target: 50, unit: "" },
];

export function KpiDashboardUtility() {
  const [kpis, setKpis] = useState<Kpi[]>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState(""), [current, setCurrent] = useState("0"), [target, setTarget] = useState("100"), [unit, setUnit] = useState(""), [step, setStep] = useState("1");
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved)) setKpis(saved.filter((k): k is Kpi => k && typeof k.id === "string" && typeof k.name === "string" && typeof k.unit === "string" && Number.isFinite(k.current) && k.current >= 0 && Number.isFinite(k.target) && k.target > 0).map(k => ({ ...k, step: Number.isFinite(k.step) && (k.step ?? 0) > 0 ? k.step : 1 })));
    } catch { /* Keep defaults if local storage is unavailable. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(kpis)); } catch { /* Optional storage. */ } } }, [kpis, loaded]);
  const valid = !!name.trim() && !!current.trim() && !!target.trim() && Number.isFinite(Number(current)) && Number(current) >= 0 && Number.isFinite(Number(target)) && Number(target) > 0 && Number.isFinite(Number(step)) && Number(step) > 0;
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setKpis(items => [...items, { id: crypto.randomUUID(), name: name.trim(), current: Number(current), target: Number(target), unit: unit.trim(), step: Number(step) }]);
    setName(""); setCurrent("0");
  };
  return <section className="utility-chemistry">
    <form className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2" onSubmit={add}>
      <label className="utility-chem-field"><span>KPI name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Study hours" required/></label>
      <label className="utility-chem-field"><span>Unit</span><input value={unit} onChange={e => setUnit(e.target.value)} placeholder="Hours, items, %"/></label>
      <label className="utility-chem-field"><span>Current value</span><input type="number" min={0} step="any" value={current} onChange={e => setCurrent(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Target</span><input type="number" min="0.000001" step="any" value={target} onChange={e => setTarget(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Quick update step</span><input type="number" min="0.000001" step="any" value={step} onChange={e=>setStep(e.target.value)} required/></label>
      <button className="utility-primary-button justify-self-start" disabled={!valid}><Plus size={14}/> Add KPI</button>
    </form>
    {!kpis.length && <p role="status">No metrics yet. Add a KPI to track a target.</p>}
    <div className="grid gap-3 sm:grid-cols-2">{kpis.map(k => {
      const percent = Math.round(k.current / k.target * 100);
      const increment = (delta: number) => setKpis(items => items.map(item => item.id === k.id ? { ...item, current: Math.max(0, item.current + delta * (item.step ?? 1)) } : item));
      return <article key={k.id} className="utility-list-card kpi-progress-card">
        <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>{k.name}</strong><button className="utility-chip" type="button" aria-label={`Remove ${k.name}`} onClick={() => setKpis(items => items.filter(item => item.id !== k.id))}><Trash2 size={14}/></button></div>
        <div className="utility-row-actions"><strong>{k.current} / {k.target} {k.unit}</strong><small>{percent}%</small></div>
        <small>{k.current >= k.target ? `${(k.current - k.target).toLocaleString()} ${k.unit} above target` : `${(k.target - k.current).toLocaleString()} ${k.unit} remaining`}</small>
        <progress aria-label={`${k.name} progress`} value={Math.min(100, percent)} max={100}/>
        <div className="kpi-quick-update"><span>Quick update · {k.step ?? 1} {k.unit}</span><button type="button" className="utility-chip" aria-label={`Decrease ${k.name} by ${k.step ?? 1}`} onClick={()=>increment(-1)}>−</button><button type="button" className="utility-chip" aria-label={`Increase ${k.name} by ${k.step ?? 1}`} onClick={()=>increment(1)}>+</button></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["current", "target"] as const).map(field => <label key={field} className="utility-chem-field"><span>{field === "current" ? "Update current" : "Update target"}</span><input type="number" step="any" min={field === "target" ? "0.000001" : "0"} value={k[field]} onChange={e => { const value = e.target.valueAsNumber; if (Number.isFinite(value) && (field === "target" ? value > 0 : value >= 0)) setKpis(items => items.map(item => item.id === k.id ? { ...item, [field]: value } : item)); }}/></label>)}
        </div>
      </article>;
    })}</div>
    <small>Metrics are saved on this device. Progress may exceed 100% when a target is surpassed.</small>
  </section>;
}
