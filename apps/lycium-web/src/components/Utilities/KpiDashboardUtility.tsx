"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import { isValidKpiTarget, kpiSnapshotCsv, kpiStatus, type Kpi, type KpiDirection } from "./kpiDashboardModel";
import { downloadText } from "../Flashcards/flashcardImport";
function EditableKpiNumber({ value, label, validate, onChange }: { value: number; label: string; validate: (value: number) => boolean; onChange: (value: number) => void }) {
  const [invalid, setInvalid] = useState<string | null>(null);
  return <label className="utility-chem-field"><span>{label}</span><input type="number" step="any" min={0} value={invalid ?? String(value)} aria-invalid={invalid !== null} onChange={event => {
    const next = event.target.valueAsNumber;
    if (Number.isFinite(next) && validate(next)) { setInvalid(null); onChange(next); }
    else setInvalid(event.target.value);
  }} onBlur={() => setInvalid(null)}/>{invalid !== null && <small role="status">Enter a valid number; last valid value is retained until then.</small>}</label>;
}
const STORAGE_KEY = "lycium_kpi_dashboard_v1";
const DEFAULTS: Kpi[] = [
  { id: "1", name: "Weekly Study Hours", current: 14, target: 20, unit: "hrs" },
  { id: "2", name: "Practice Problems Solved", current: 42, target: 50, unit: "" },
];

export function KpiDashboardUtility() {
  const [kpis, setKpis] = useState<Kpi[]>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [direction, setDirection] = useState<KpiDirection>("increase");
  const [exportError, setExportError] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string; unit: string } | null>(null);
  const [name, setName] = useState(""), [current, setCurrent] = useState("0"), [target, setTarget] = useState("100"), [unit, setUnit] = useState("");
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved)) setKpis(saved.filter((k): k is Kpi => k && typeof k.id === "string" && typeof k.name === "string" && typeof k.unit === "string" && Number.isFinite(k.current) && k.current >= 0 && isValidKpiTarget(k.target, k.direction === "decrease" ? "decrease" : "increase")));
    } catch { /* Keep defaults if local storage is unavailable. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(kpis)); } catch { /* Optional storage. */ } } }, [kpis, loaded]);
  const valid = !!name.trim() && !!current.trim() && !!target.trim() && Number.isFinite(Number(current)) && Number(current) >= 0 && isValidKpiTarget(Number(target), direction);
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setKpis(items => [...items, { id: crypto.randomUUID(), name: name.trim(), current: Number(current), target: Number(target), unit: unit.trim(), direction }]);
    setName(""); setCurrent("0");
  };
  return <section className="utility-chemistry" inert={!loaded}>
    <form className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2" onSubmit={add}>
      <label className="utility-chem-field"><span>KPI name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Study hours" required/></label>
      <label className="utility-chem-field"><span>Unit</span><input value={unit} onChange={e => setUnit(e.target.value)} placeholder="Hours, items, %"/></label>
      <label className="utility-chem-field"><span>Current value</span><input type="number" min={0} step="any" value={current} onChange={e => setCurrent(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Target</span><input type="number" min={0} step="any" value={target} onChange={e => setTarget(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Goal direction</span><select value={direction} onChange={e => setDirection(e.target.value as KpiDirection)}>
        <option value="increase">At least (higher is better)</option><option value="decrease">At most (lower is better)</option>
      </select></label>
      <button className="utility-primary-button justify-self-start" disabled={!valid}><Plus size={14}/> Add KPI</button>
    </form>
    {!kpis.length && <p role="status">No metrics yet. Add a KPI to track a target.</p>}
    <div className="grid gap-3 sm:grid-cols-2">{kpis.map(k => {
      const { met, percentText, progress, gapLabel } = kpiStatus(k);
      return <article key={k.id} className="utility-list-card" aria-label={k.name}>
        <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>{k.name}</strong><button type="button" className="utility-chip" onClick={() => setEditing({ id: k.id, name: k.name, unit: k.unit })}>Edit metric details</button><button className="utility-chip" type="button" aria-label={`Remove ${k.name}`} onClick={() => setKpis(items => items.filter(item => item.id !== k.id))}><Trash2 size={14}/></button></div>
        {editing?.id === k.id && <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          if (!editing.name.trim()) return;
          setKpis(items => items.map(item => item.id === k.id ? { ...item, name: editing.name.trim(), unit: editing.unit.trim() } : item));
          setEditing(null);
        }}>
          <label className="utility-chem-field"><span>Edit metric name</span><input value={editing.name} required onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
          <label className="utility-chem-field"><span>Edit metric unit</span><input value={editing.unit} onChange={event => setEditing({ ...editing, unit: event.target.value })}/></label>
          <div className="utility-row-actions"><button className="utility-chip" disabled={!editing.name.trim()}>Save metric details</button><button className="utility-chip" type="button" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>}
        <div className="utility-row-actions"><strong>{k.current} / {k.target} {k.unit}</strong><small>{percentText} · {met ? "Goal met" : "Goal not met"}</small></div>
        <small>{gapLabel}</small>
        <progress aria-label={`${k.name} progress`} value={progress} max={100}/>
        <label className="utility-chem-field"><span>Metric goal direction</span><select value={k.direction === "decrease" ? "decrease" : "increase"} onChange={e => {
          const next = e.target.value as KpiDirection;
          setKpis(items => items.map(item => item.id === k.id ? { ...item, direction: next } : item));
        }}><option value="increase" disabled={k.target === 0}>At least (higher is better)</option><option value="decrease">At most (lower is better)</option></select></label>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["current", "target"] as const).map(field => <EditableKpiNumber key={field} label={field === "current" ? "Update current" : "Update target"} value={k[field]} validate={value => field === "target" ? isValidKpiTarget(value, k.direction === "decrease" ? "decrease" : "increase") : value >= 0} onChange={value => setKpis(items => items.map(item => item.id === k.id ? { ...item, [field]: value } : item))}/>) }
        </div>
      </article>;
    })}</div>
    <div className="utility-row-actions"><button className="utility-chip" type="button" disabled={!kpis.length} onClick={() => {
      try { downloadText(kpiSnapshotCsv(kpis), "kpi-snapshot.csv", "text/csv;charset=utf-8"); setExportError(""); }
      catch (error) { setExportError(error instanceof Error ? error.message : "Could not export metrics."); }
    }}><Download size={14}/> Export KPI CSV</button></div>
    {exportError && <p role="alert">{exportError}</p>}
    <small>Metrics are saved on this device. Attainment may exceed 100% for higher-is-better targets. For lower-is-better targets, reaching the limit is 100%.</small>
  </section>;
}
