"use client";

import { useState } from "react";
import { runOneWayAnova } from "./hypothesisTestModel";

export function OneWayAnovaPanel({ alpha }: { alpha: number }) {
  const [groups, setGroups] = useState("4, 5, 6, 7\n7, 8, 9, 10\n9, 10, 11, 12");
  let result: ReturnType<typeof runOneWayAnova> | undefined;
  let error = "";
  try {
    result = runOneWayAnova(groups.trim().split(/\n/).filter(line => line.trim()).map(line => line.split(",").map(v => v.trim() ? Number(v) : NaN)), alpha);
  } catch (cause) { error = cause instanceof Error ? cause.message : "Invalid group data."; }
  return <details className="utility-diagram-card"><summary>One-way ANOVA</summary>
    <label className="utility-chem-field">Observations, one comma-separated group per line
      <textarea rows={5} value={groups} onChange={event => setGroups(event.target.value)}/>
    </label>
    <p>Assumes independent observations, approximately normal residuals and similar group variances. Inspect these assumptions before interpreting the test.</p>
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p role="status">F({result.df1}, {result.df2}) = {result.statistic.toFixed(4)} · p = {result.pValue.toPrecision(4)} · {result.reject ? "Reject" : "Do not reject"} equal means</p>
      <p>Right-tail rejection region begins at F = {result.critical.toFixed(3)}. Observed F = {result.statistic.toFixed(3)}.</p>
      <div aria-label="F statistic and rejection threshold" style={{ position: "relative", height: 22, background: "var(--surface-muted, #cbd5e1)", borderRadius: 4 }}>
        <div style={{ position: "absolute", left: `${result.critical / Math.max(result.critical, result.statistic, 1) * 85}%`, right: 0, height: "100%", background: "#e49a6577" }}/>
        <div style={{ position: "absolute", left: `${result.statistic / Math.max(result.critical, result.statistic, 1) * 85}%`, height: "100%", borderLeft: "3px solid #2563eb" }}/>
      </div>
      <table className="utility-table-compact"><thead><tr><th>Group</th><th>Mean</th><th>Individual CI</th></tr></thead><tbody>{result.summaries.map((g, i) =>
        <tr key={i}><td>{i + 1}</td><td>{g.mean.toFixed(3)}</td><td>[{g.low.toFixed(3)}, {g.high.toFixed(3)}]</td></tr>)}</tbody></table>
    </>}
  </details>;
}
