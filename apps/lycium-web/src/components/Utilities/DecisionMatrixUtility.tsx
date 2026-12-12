"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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

  const ranked = useMemo(() => scoreDecisionOptions(criteria, options), [criteria, options]);
  const leader = ranked[0];
  const leaders = criteria.length && leader ? ranked.filter(row => row.weightedScore === leader.weightedScore) : [];

  return (
    <div className="utility-chemistry" style={{ gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <div className="utility-list-card">
        <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
          <strong style={{ fontSize: "0.85rem" }}>Criteria (Weight 1–10)</strong>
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

      <div className="utility-table-scroll" role="region" aria-label="Decision score table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Option</th>
              {criteria.map((c) => (
                <th key={c.id}>{c.name} (×{c.weight})</th>
              ))}
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {options.map((opt) => {
              const res = ranked.find((r) => r.option.id === opt.id);
              return (
                <tr key={opt.id}>
                  <td>
                    <input
                      aria-label="Option name"
                      value={opt.name}
                      onChange={(e) => setOptions((curr) => curr.map((o) => (o.id === opt.id ? { ...o, name: e.target.value } : o)))}
                    />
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
                  <td><strong>{criteria.length && res ? `${res.percent}%` : "—"}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        className="utility-chem-action"
        onClick={() => setOptions((curr) => [...curr, { id: `o${Date.now()}`, name: `Option ${curr.length + 1}`, scores: {} }])}
      >
        <Plus size={14} /> Add Option
      </button>

      {!criteria.length && <p role="status">Add a criterion to compare the options.</p>}
      {leader && leaders.length > 0 && (
        <div className="utility-verdict is-pass" role="status">
          {leaders.length > 1 ? "Tied for top choice: " : "Top choice: "}
          <strong>{leaders.map(({ option }) => option.name.trim() || "Untitled option").join(", ")}</strong>
          {" "}({leader.percent}% · {leader.weightedScore}/{leader.maxPossible} pts)
        </div>
      )}
    </div>
  );
}
