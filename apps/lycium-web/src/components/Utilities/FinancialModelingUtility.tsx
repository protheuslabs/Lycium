"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { amortizeLoan } from "./loanAmortization";
import { Download, FilePlus2, Plus, Save, Trash2, Upload } from "lucide-react";
import { UtilityLineChart } from "./UtilityLineChart";
import { createFinancialModel, financialProjectionCsv, projectScenario, scenarioSummary, validateFinancialModel, type FinancialModelDocument, type FinancialScenario } from "./financialModelingModel";
import { listFinancialModels, loadFinancialModel, saveFinancialModel, type SavedFinancialModel } from "./financialModelingStorage";
import "./financialModeling.css";

const money = (value: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
function downloadModel(document: FinancialModelDocument) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: "application/json" }));
  const link = window.document.createElement("a"); link.href = url; link.download = `${document.title.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "financial-model"}.lycium-finance.json`; link.click(); URL.revokeObjectURL(url);
}
function downloadProjectionCsv(document: FinancialModelDocument, entries: Array<{ scenario: string; rows: ReturnType<typeof projectScenario> }>) {
  const url = URL.createObjectURL(new Blob([financialProjectionCsv(entries)], { type: "text/csv;charset=utf-8" }));
  const link = window.document.createElement("a"); link.href = url; link.download = `${document.title.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "financial-model"}-projection.csv`; link.click(); URL.revokeObjectURL(url);
}

export function FinancialModelingUtility() {
  const [model, setModel] = useState<FinancialModelDocument | null>(null);
  const [projects, setProjects] = useState<SavedFinancialModel[]>([]);
  const [saveState, setSaveState] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = useCallback((mutate: (current: FinancialModelDocument) => FinancialModelDocument) => {
    setModel(current => current ? ({ ...mutate(current), updatedAt: new Date().toISOString() }) : current);
    setSaveState("saving");
  }, []);
  const refresh = useCallback(async () => setProjects(await listFinancialModels()), []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const saved = await listFinancialModels();
        if (!active) return;
        setProjects(saved);
        const initial = saved[0]?.document ?? createFinancialModel();
        setModel(initial);
        if (!saved.length) await saveFinancialModel(initial);
        if (active) setSaveState("saved");
      } catch (cause) {
        if (active) { setError(cause instanceof Error ? cause.message : "Could not open financial model storage."); setSaveState("error"); }
      }
    })();
    return () => { active = false; if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  useEffect(() => {
    if (!model || saveState === "loading") return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void saveFinancialModel(model).then(refresh).then(() => { setSaveState("saved"); setError(""); }).catch(cause => { setSaveState("error"); setError(cause instanceof Error ? cause.message : "Could not save this model. Export a copy before closing."); });
    }, 250);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [model, saveState, refresh]);

  const calculated = useMemo(() => model?.scenarios.map(scenario => { const rows = projectScenario(model, scenario); return { scenario, rows, summary: scenarioSummary(rows, model.initialCash) }; }) ?? [], [model]);

  const createProject = () => { setModel(createFinancialModel(`Financial model ${projects.length + 1}`)); setNotice("New model created."); setError(""); };
  const openProject = async (id: string) => {
    try { const record = await loadFinancialModel(id); if (record) { setModel(record.document); setNotice(`Opened ${record.title}.`); } }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not open this model."); }
  };
  const addScenario = () => update(current => ({ ...current, scenarios: [...current.scenarios, { id: crypto.randomUUID(), name: `Scenario ${current.scenarios.length + 1}`, revenueMultiplier: 1, growthAdjustmentPct: 0, expenseMultiplier: 1, capitalMultiplier: 1 }] }));
  const addRevenue = () => update(current => ({ ...current, revenueStreams: [...current.revenueStreams, { id: crypto.randomUUID(), name: `Revenue ${current.revenueStreams.length + 1}`, monthOneRevenue: 0, growthPct: 0, variableCostPct: 0 }] }));
  const addExpense = (group: "operatingExpenses" | "personnelExpenses") => update(current => ({ ...current, [group]: [...current[group], { id: crypto.randomUUID(), name: group === "operatingExpenses" ? `Operating cost ${current[group].length + 1}` : `Personnel ${current[group].length + 1}`, monthlyAmount: 0, monthlyGrowthPct: 0 }] }));

  const importProject = async (file: File) => {
    try {
      if (file.size > 2_000_000) throw new Error("Financial model imports are limited to 2 MB.");
      const document = validateFinancialModel(JSON.parse(await file.text()));
      setModel({ ...document, id: crypto.randomUUID(), updatedAt: new Date().toISOString() });
      setNotice(`Imported ${document.title}.`); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This financial model could not be imported."); }
  };

  if (!model) return <div className="financial-model-loading" role="status">{saveState === "error" ? error : "Opening saved financial models…"}</div>;

  const projectionByScenario = calculated.map(({ scenario, rows }, index) => ({ label: scenario.name, values: rows.map(row => row.endingCash), color: ["#3f7edb", "#29a17b", "#cf7d42", "#8b62b8"][index % 4] }));
  const updateScenario = (id: string, patch: Partial<FinancialScenario>) => update(current => ({ ...current, scenarios: current.scenarios.map(scenario => scenario.id === id ? { ...scenario, ...patch } : scenario) }));
  const removeEntry = (group: "revenueStreams" | "operatingExpenses" | "personnelExpenses", id: string) => update(current => ({ ...current, [group]: current[group].filter(item => item.id !== id) }));

  return <div className="financial-model-studio">
    <header className="financial-model-toolbar">
      <label className="financial-model-name">Model<input aria-label="Financial model name" value={model.title} onChange={event => update(current => ({ ...current, title: event.target.value }))}/></label>
      <select aria-label="Saved financial models" value={model.id} onChange={event => void openProject(event.target.value)}>{projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select>
      <button type="button" onClick={createProject} aria-label="New financial model" title="New financial model"><FilePlus2 size={16}/><span>New</span></button>
      <button type="button" onClick={() => fileRef.current?.click()} aria-label="Import financial model"><Upload size={16}/><span>Import</span></button>
      <button type="button" onClick={() => downloadModel(model)} aria-label="Export financial model"><Download size={16}/><span>Export</span></button>
      <button type="button" onClick={() => downloadProjectionCsv(model, calculated.map(({ scenario, rows }) => ({ scenario: scenario.name, rows })))} aria-label="Export monthly projection as CSV"><Download size={16}/><span>CSV</span></button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void importProject(file); event.currentTarget.value = ""; }}/>
      <span role="status" className={`financial-model-save is-${saveState}`}><Save size={14}/>{saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Opening…"}</span>
    </header>
    {error && <p role="alert" className="financial-model-error">{error}</p>}{notice && <p role="status" className="financial-model-notice">{notice}</p>}
    <div className="financial-model-assumptions">
      <label>Starting cash<input aria-label="Starting cash" type="number" step="1000" value={model.initialCash} onChange={event => update(current => ({ ...current, initialCash: Number(event.target.value) }))}/></label>
      <label>Projection horizon<select aria-label="Projection horizon" value={model.horizonMonths} onChange={event => update(current => ({ ...current, horizonMonths: Number(event.target.value), capitalExpenses: current.capitalExpenses.map(item => ({ ...item, month: Math.min(item.month, Number(event.target.value)) })), financing: current.financing.map(item => ({ ...item, month: Math.min(item.month, Number(event.target.value)) })) }))}>{[6, 12, 18, 24, 36].map(value => <option key={value} value={value}>{value} months</option>)}</select></label>
      <label>Currency<select aria-label="Currency" value={model.currency} onChange={event => update(current => ({ ...current, currency: event.target.value }))}><option value="USD">USD — US Dollar</option><option value="CAD">CAD — Canadian Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option><option value="AUD">AUD — Australian Dollar</option></select></label>
    </div>
    {calculated[0] && <section className="financial-model-snapshot" aria-label="Base scenario summary"><div><span>{calculated[0].scenario.name || "First scenario"} · ending cash</span><strong>{money(calculated[0].summary.endingCash, model.currency)}</strong><small>Month {model.horizonMonths}</small></div><div><span>Operating break-even</span><strong>{calculated[0].summary.breakEvenMonth === null ? "Not in forecast" : `Month ${calculated[0].summary.breakEvenMonth}`}</strong><small>Excludes financing and capital events</small></div><div><span>Lowest projected cash</span><strong>{money(calculated[0].summary.minimumCash, model.currency)}</strong><small>{calculated[0].summary.cashExhaustionMonth === null ? "Cash never falls below zero" : calculated[0].summary.cashExhaustionMonth === 0 ? "Below zero at opening" : `Below zero in month ${calculated[0].summary.cashExhaustionMonth}`}</small></div></section>}
    <div className="financial-model-grid">
      <section className="financial-model-card"><header><div><h2>Revenue streams</h2><p>Month-one revenue, monthly growth, and direct variable costs.</p></div><button type="button" onClick={addRevenue} aria-label="Add revenue stream"><Plus size={16}/></button></header>
        {model.revenueStreams.map(stream => <div className="financial-model-entry" key={stream.id}><input aria-label="Revenue stream name" value={stream.name} onChange={event => update(current => ({ ...current, revenueStreams: current.revenueStreams.map(item => item.id === stream.id ? { ...item, name: event.target.value } : item) }))}/><label>Month 1<input aria-label={`${stream.name} month one revenue`} type="number" min="0" step="100" value={stream.monthOneRevenue} onChange={event => update(current => ({ ...current, revenueStreams: current.revenueStreams.map(item => item.id === stream.id ? { ...item, monthOneRevenue: Number(event.target.value) } : item) }))}/></label><label>Growth %<input aria-label={`${stream.name} monthly growth`} type="number" step="0.5" value={stream.growthPct} onChange={event => update(current => ({ ...current, revenueStreams: current.revenueStreams.map(item => item.id === stream.id ? { ...item, growthPct: Number(event.target.value) } : item) }))}/></label><label>Variable cost %<input aria-label={`${stream.name} variable cost`} type="number" min="0" max="100" step="1" value={stream.variableCostPct} onChange={event => update(current => ({ ...current, revenueStreams: current.revenueStreams.map(item => item.id === stream.id ? { ...item, variableCostPct: Number(event.target.value) } : item) }))}/></label><button type="button" aria-label={`Delete ${stream.name}`} onClick={() => removeEntry("revenueStreams", stream.id)}><Trash2 size={14}/></button></div>)}
      </section>
      <section className="financial-model-card"><header><div><h2>Operating expenses</h2><p>Recurring non-payroll operating costs.</p></div><button type="button" onClick={() => addExpense("operatingExpenses")} aria-label="Add operating expense"><Plus size={16}/></button></header>
        {model.operatingExpenses.map(item => <div className="financial-model-entry financial-model-entry-compact" key={item.id}><input aria-label="Operating expense name" value={item.name} onChange={event => update(current => ({ ...current, operatingExpenses: current.operatingExpenses.map(row => row.id === item.id ? { ...row, name: event.target.value } : row) }))}/><label>Monthly amount<input aria-label={`${item.name} monthly amount`} type="number" min="0" step="100" value={item.monthlyAmount} onChange={event => update(current => ({ ...current, operatingExpenses: current.operatingExpenses.map(row => row.id === item.id ? { ...row, monthlyAmount: Number(event.target.value) } : row) }))}/></label><label>Growth %<input aria-label={`${item.name} monthly growth`} type="number" step="0.5" value={item.monthlyGrowthPct} onChange={event => update(current => ({ ...current, operatingExpenses: current.operatingExpenses.map(row => row.id === item.id ? { ...row, monthlyGrowthPct: Number(event.target.value) } : row) }))}/></label><button type="button" aria-label={`Delete ${item.name}`} onClick={() => removeEntry("operatingExpenses", item.id)}><Trash2 size={14}/></button></div>)}
      </section>
      <section className="financial-model-card"><header><div><h2>Personnel</h2><p>Monthly payroll and benefits budget by group.</p></div><button type="button" onClick={() => addExpense("personnelExpenses")} aria-label="Add personnel expense"><Plus size={16}/></button></header>
        {model.personnelExpenses.map(item => <div className="financial-model-entry financial-model-entry-compact" key={item.id}><input aria-label="Personnel expense name" value={item.name} onChange={event => update(current => ({ ...current, personnelExpenses: current.personnelExpenses.map(row => row.id === item.id ? { ...row, name: event.target.value } : row) }))}/><label>Monthly amount<input aria-label={`${item.name} monthly amount`} type="number" min="0" step="100" value={item.monthlyAmount} onChange={event => update(current => ({ ...current, personnelExpenses: current.personnelExpenses.map(row => row.id === item.id ? { ...row, monthlyAmount: Number(event.target.value) } : row) }))}/></label><label>Growth %<input aria-label={`${item.name} monthly growth`} type="number" step="0.5" value={item.monthlyGrowthPct} onChange={event => update(current => ({ ...current, personnelExpenses: current.personnelExpenses.map(row => row.id === item.id ? { ...row, monthlyGrowthPct: Number(event.target.value) } : row) }))}/></label><button type="button" aria-label={`Delete ${item.name}`} onClick={() => removeEntry("personnelExpenses", item.id)}><Trash2 size={14}/></button></div>)}
      </section>
      <section className="financial-model-card"><header><div><h2>Loans and debt service</h2><p>Fixed-rate monthly payments begin one month after funding.</p></div>
        <button type="button" disabled={(model.loans?.length ?? 0) >= 10} onClick={() => update(current => ({ ...current, loans: [...(current.loans ?? []), { id: crypto.randomUUID(), name: "New loan", principal: 10000, annualRate: 6, months: 24, startMonth: 1 }] }))}><Plus size={14}/> Add loan</button></header>
        {(model.loans ?? []).map(loan => <div key={loan.id}>
          <div className="financial-model-entry financial-model-entry-compact">
            <input aria-label="Loan name" value={loan.name} onChange={e => update(c => ({ ...c, loans: c.loans?.map(l => l.id === loan.id ? { ...l, name: e.target.value } : l) }))}/>
            {(["principal", "annualRate", "months", "startMonth"] as const).map(key => <label key={key}>{{ principal: "Principal", annualRate: "APR %", months: "Months", startMonth: "Funding month" }[key]}
              <input type="number" min={key === "annualRate" ? 0 : 1} value={loan[key]} onChange={e => update(c => ({ ...c, loans: c.loans?.map(l => l.id === loan.id ? { ...l, [key]: Number(e.target.value) } : l) }))}/></label>)}
            <button type="button" aria-label="Delete loan" onClick={() => update(c => ({ ...c, loans: c.loans?.filter(l => l.id !== loan.id) }))}><Trash2 size={14}/></button>
          </div>
          <details><summary>Amortization schedule</summary><div className="financial-table-wrap"><table><thead><tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead>
            <tbody>{amortizeLoan(loan).map(p => <tr key={p.month}><th>{p.month}</th><td>{money(p.payment, model.currency)}</td><td>{money(p.principal, model.currency)}</td><td>{money(p.interest, model.currency)}</td><td>{money(p.balance, model.currency)}</td></tr>)}</tbody></table></div></details>
        </div>)}
      </section>
      <section className="financial-model-card"><header><div><h2>Capital and financing</h2><p>One-time events during the forecast.</p></div><div><button type="button" onClick={() => update(current => ({ ...current, capitalExpenses: [...current.capitalExpenses, { id: crypto.randomUUID(), name: `Capital purchase ${current.capitalExpenses.length + 1}`, amount: 0, month: 1 }] }))} aria-label="Add capital expense"><Plus size={14}/> CapEx</button><button type="button" onClick={() => update(current => ({ ...current, financing: [...current.financing, { id: crypto.randomUUID(), name: `Financing ${current.financing.length + 1}`, amount: 0, month: 1 }] }))} aria-label="Add financing event"><Plus size={14}/> Finance</button></div></header>
        {[...model.capitalExpenses.map(item => ({ ...item, type: "capital" as const })), ...model.financing.map(item => ({ ...item, type: "financing" as const }))].map(item => <div className="financial-model-entry financial-model-entry-compact" key={item.id}><input aria-label={`${item.type} event name`} value={item.name} onChange={event => update(current => item.type === "capital" ? ({ ...current, capitalExpenses: current.capitalExpenses.map(row => row.id === item.id ? { ...row, name: event.target.value } : row) }) : ({ ...current, financing: current.financing.map(row => row.id === item.id ? { ...row, name: event.target.value } : row) }))}/><label>Amount<input aria-label={`${item.name} amount`} type="number" step="100" value={item.amount} onChange={event => update(current => item.type === "capital" ? ({ ...current, capitalExpenses: current.capitalExpenses.map(row => row.id === item.id ? { ...row, amount: Number(event.target.value) } : row) }) : ({ ...current, financing: current.financing.map(row => row.id === item.id ? { ...row, amount: Number(event.target.value) } : row) }))}/></label><label>Month<select aria-label={`${item.name} month`} value={item.month} onChange={event => update(current => item.type === "capital" ? ({ ...current, capitalExpenses: current.capitalExpenses.map(row => row.id === item.id ? { ...row, month: Number(event.target.value) } : row) }) : ({ ...current, financing: current.financing.map(row => row.id === item.id ? { ...row, month: Number(event.target.value) } : row) }))}>{Array.from({ length: model.horizonMonths }, (_, index) => <option key={index + 1} value={index + 1}>M{index + 1}</option>)}</select></label><button type="button" aria-label={`Delete ${item.name}`} onClick={() => update(current => item.type === "capital" ? ({ ...current, capitalExpenses: current.capitalExpenses.filter(row => row.id !== item.id) }) : ({ ...current, financing: current.financing.filter(row => row.id !== item.id) }))}><Trash2 size={14}/></button></div>)}
      </section>
    </div>
    <section className="financial-model-scenarios"><header><div><h2>Scenario comparison</h2><p>Adjust assumptions relative to the base inputs; each case is calculated from the same monthly model.</p></div><button type="button" onClick={addScenario}><Plus size={15}/> Add scenario</button></header>
      <div className="financial-scenario-grid">{calculated.map(({ scenario, summary }) => <article className="financial-scenario-card" key={scenario.id}><label>Scenario name<input aria-label="Scenario name" value={scenario.name} onChange={event => updateScenario(scenario.id, { name: event.target.value })}/></label><strong>{money(summary.endingCash, model.currency)}</strong><small>Cash at month {model.horizonMonths}</small><dl><div><dt>Break-even</dt><dd>{summary.breakEvenMonth === null ? "Not reached" : `Month ${summary.breakEvenMonth}`}</dd></div><div><dt>Cash exhausted</dt><dd>{summary.cashExhaustionMonth === null ? "Not within forecast" : summary.cashExhaustionMonth === 0 ? "At opening" : `Month ${summary.cashExhaustionMonth}`}</dd></div><div><dt>Revenue factor</dt><dd>{scenario.revenueMultiplier.toFixed(2)}×</dd></div><div><dt>Expense factor</dt><dd>{scenario.expenseMultiplier.toFixed(2)}×</dd></div></dl><label>Revenue adjustment<input aria-label={`${scenario.name} revenue multiplier`} type="number" min="0" step="0.05" value={scenario.revenueMultiplier} onChange={event => updateScenario(scenario.id, { revenueMultiplier: Number(event.target.value) })}/></label><label>Growth adjustment (pp)<input aria-label={`${scenario.name} growth adjustment`} type="number" step="0.5" value={scenario.growthAdjustmentPct} onChange={event => updateScenario(scenario.id, { growthAdjustmentPct: Number(event.target.value) })}/></label><label>Expense adjustment<input aria-label={`${scenario.name} expense multiplier`} type="number" min="0" step="0.05" value={scenario.expenseMultiplier} onChange={event => updateScenario(scenario.id, { expenseMultiplier: Number(event.target.value) })}/></label><label>Capital spending adjustment<input aria-label={`${scenario.name} capital multiplier`} type="number" min="0" step="0.05" value={scenario.capitalMultiplier} onChange={event => { const value = event.target.valueAsNumber; if (Number.isFinite(value) && value >= 0) updateScenario(scenario.id, { capitalMultiplier: value }); }}/></label>{model.scenarios.length > 1 && <button type="button" className="financial-scenario-remove" onClick={() => update(current => ({ ...current, scenarios: current.scenarios.filter(item => item.id !== scenario.id) }))}>Remove scenario</button>}</article>)}</div>
      <UtilityLineChart title="Ending cash by scenario" xLabel="Projection month" yLabel={model.currency} series={projectionByScenario}/>
    </section>
    <section className="financial-model-projection"><header><div><h2>Monthly cash projection</h2><p>Amounts use the selected currency. Operating break-even excludes capital spending and financing.</p></div></header>
      <div className="financial-table-wrap"><table><thead><tr><th>Month</th><th>Revenue</th><th>Variable costs</th><th>Operating costs</th><th>Personnel</th><th>CapEx</th><th>Financing</th><th>Net operating</th><th>Net cash flow</th><th>Ending cash</th></tr></thead><tbody>{calculated[0]?.rows.map(row => <tr key={row.month}><th>M{row.month}</th><td>{money(row.revenue, model.currency)}</td><td>{money(row.variableCosts, model.currency)}</td><td>{money(row.operatingExpenses, model.currency)}</td><td>{money(row.personnel, model.currency)}</td><td>{money(row.capitalExpenses, model.currency)}</td><td>{money(row.financing, model.currency)}</td><td className={row.netOperating >= 0 ? "is-positive" : "is-negative"}>{money(row.netOperating, model.currency)}</td><td>{money(row.netCashFlow, model.currency)}</td><td>{money(row.endingCash, model.currency)}</td></tr>)}</tbody></table></div>
    </section>
    <p className="financial-model-disclaimer">Planning illustration only, not an accounting system, investment recommendation, or cash-flow guarantee. Review assumptions before relying on a projection.</p>
  </div>;
}
