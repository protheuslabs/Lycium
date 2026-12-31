"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Download, Plus, Trash2, Trophy } from "lucide-react";
import { decisionScaleValue, scoreDecisionOptions, type DecisionCriterion, type DecisionOption } from "./decisionMatrixModel";
import "./studentUtilities.css";

export function DecisionMatrixUtility() {
  const [criteria, setCriteria] = useState<DecisionCriterion[]>([
    { id: "c1", name: "Cost", weight: 8 },
    { id: "c2", name: "Quality", weight: 9 },
    { id: "c3", name: "Speed", weight: 6 },
  ]);
  const [options, setOptions] = useState<DecisionOption[]>([
    { id: "o1", name: "Option A", scores: { c1: 8, c2: 7, c3: 6 } },
    { id: "o2", name: "Option B", scores: { c1: 6, c2: 9, c3: 8 } },
  ]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium-decision-matrix-v1") || "null") as { criteria?: DecisionCriterion[]; options?: DecisionOption[] } | null;
      if (saved?.criteria?.length && saved.options) {
        setCriteria(saved.criteria);
        setOptions(saved.options);
      }
    } catch { /* Keep the sample matrix when saved state is unreadable. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lycium-decision-matrix-v1", JSON.stringify({ criteria, options }));
  }, [criteria, hydrated, options]);

  const ranked = useMemo(() => scoreDecisionOptions(criteria, options), [criteria, options]);
  const leader = ranked[0];
  const leaders = criteria.length && leader ? ranked.filter(row => row.weightedScore === leader.weightedScore) : [];
  const exportScores = () => {
    const cell = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Option", ...criteria.map(c => `${c.name} (weight ${c.weight})`), "Weighted score", "Maximum", "Percent"],
      ...ranked.map(({ option, weightedScore, maxPossible, percent }) => [option.name, ...criteria.map(c => String(option.scores[c.id] ?? 0)), String(weightedScore), String(maxPossible), String(percent)])];
    const url = URL.createObjectURL(new Blob([rows.map(row => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "decision-matrix.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry" style={{ gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <div className="utility-list-card">
        <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
          <strong style={{ fontSize: "0.85rem" }}>Criteria (Weight 1–10)</strong>
          <button type="button" className="utility-chip" disabled={!criteria.length} onClick={() => setCriteria(current => current.map(c => ({ ...c, weight: 1 })))}>Equal weights</button>
          <button
            type="button"
            className="utility-chip"
            onClick={() => setCriteria((c) => [...c, { id: `c${Date.now()}`, name: "New Criterion", weight: 5 }])}
          >
            <Plus size={13} /> Criterion
          </button>
        </div>
        {criteria.map((c) => (
          <div key={c.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px auto", gap: 6, alignItems: "center" }}>
            <input
              aria-label="Criterion name"
              value={c.name}
              onChange={(e) => setCriteria((curr) => curr.map((item) => (item.id === c.id ? { ...item, name: e.target.value } : item)))}
              style={{ minWidth: 0, width: "100%" }}
            />
            <input
              type="number"
              min={1}
              max={10}
              aria-label={`Weight for ${c.name}`}
              value={c.weight}
              onChange={(e) => setCriteria((curr) => curr.map((item) => (item.id === c.id ? { ...item, weight: decisionScaleValue(e.target.valueAsNumber, 1) } : item)))}
              style={{ minWidth: 0, width: "100%" }}
            />
            <button type="button" className="utility-chip" aria-label={`Remove ${c.name}`} onClick={() => setCriteria((curr) => curr.filter((i) => i.id !== c.id))}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      <div className="utility-table-scroll decision-matrix-table" role="region" aria-label="Decision score table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Option</th>
              {criteria.map((c) => (
                <th key={c.id}>{c.name} (×{c.weight})</th>
              ))}
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map(({ option: opt, weightedScore, maxPossible, percent }, index) => {
              const isLeader = index === 0 && criteria.length > 0;
              return (
                <tr key={opt.id} className={isLeader ? "is-decision-leader" : undefined}>
                  <td><span className="decision-rank">{index + 1}</span></td>
                  <td>
                    <div className="decision-option-name">
                      <input
                        aria-label={`Name for option ${index + 1}`}
                        value={opt.name}
                        onChange={(e) => setOptions((curr) => curr.map((o) => (o.id === opt.id ? { ...o, name: e.target.value } : o)))}
                      />
                      <button type="button" className="utility-chip" aria-label={`Duplicate ${opt.name}`} onClick={() => setOptions(curr => [...curr, { id: crypto.randomUUID(), name: `${opt.name} copy`, scores: { ...opt.scores } }])}><Copy size={13}/></button>
                      <button type="button" className="decision-remove-option" aria-label={`Remove ${opt.name || `option ${index + 1}`}`} onClick={() => setOptions((curr) => curr.filter((option) => option.id !== opt.id))}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                  {criteria.map((c) => (
                    <td key={c.id}>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        aria-label={`${opt.name} ${c.name}`}
                        value={opt.scores[c.id] ?? 0}
                        onChange={(e) =>
                          setOptions((curr) =>
                            curr.map((o) =>
                              o.id === opt.id ? { ...o, scores: { ...o.scores, [c.id]: decisionScaleValue(e.target.valueAsNumber, 0) } } : o,
                            ),
                          )
                        }
                        style={{ width: 56 }}
                      />
                    </td>
                  ))}
                  <td><strong>{criteria.length ? `${percent}%` : "—"}</strong><small className="decision-points">{weightedScore}/{maxPossible} pts</small></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}><button
        type="button"
        className="utility-chem-action"
        onClick={() => setOptions((curr) => [...curr, { id: `o${Date.now()}`, name: `Option ${curr.length + 1}`, scores: {} }])}
      >
        <Plus size={14} /> Add Option
      </button><button type="button" className="utility-chip" disabled={!criteria.length || !options.length} onClick={exportScores}><Download size={14}/> Export CSV</button></div>

      {!criteria.length && <p role="status">Add a criterion to compare the options.</p>}
      {leader && leaders.length > 0 && (
        <div className="decision-leader-summary" role="status">
          <span className="decision-leader-icon"><Trophy size={16} /></span>
          <div><small>Highest weighted score</small>
            <strong>{leaders.length > 1 ? "Tied for top choice: " : "Top choice: "}{leaders.map(({ option }) => option.name.trim() || "Untitled option").join(", ")}</strong></div>
          <span className="decision-leader-score">{leader.percent}%</span>
        </div>
      )}
    </div>
  );
}
