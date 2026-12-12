"use client";

import { useMemo, useState } from "react";
import { compareTextLines, type TextDiffRow } from "./textDiffModel";
import "./studentUtilities.css";

export function TextDiffUtility() {
  const [left, setLeft] = useState("Line 1: Alpha\nLine 2: Beta\nLine 3: Gamma");
  const [right, setRight] = useState("Line 1: Alpha\nLine 2: Beta Updated\nLine 3: Gamma\nLine 4: Delta");

  const [changesOnly, setChangesOnly] = useState(false);
  const { rows, error } = useMemo(() => {
    try { return { rows: compareTextLines(left, right), error: "" }; }
    catch (cause) { return { rows: [] as TextDiffRow[], error: cause instanceof Error ? cause.message : "Comparison unavailable." }; }
  }, [left, right]);
  const added = rows.filter(r => r.kind === "added").length;
  const removed = rows.filter(r => r.kind === "removed").length;
  const visible = changesOnly ? rows.filter(r => r.kind !== "unchanged") : rows;

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Original</span><textarea rows={5} value={left} onChange={(e) => setLeft(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Modified</span><textarea rows={5} value={right} onChange={(e) => setRight(e.target.value)} /></label>
      </div>
      {error ? <p role="alert">{error}</p> : <div className="utility-list-card">
        <p role="status">{added} added · {removed} removed</p>
        <label className="utility-inline-check"><input type="checkbox" checked={changesOnly} onChange={event => setChangesOnly(event.target.checked)} />Show changes only</label>
        {!visible.length && <p>{left || right ? "No differing lines." : "Enter text to compare."}</p>}
        {visible.map(r => (
          <div key={`${r.oldLine ?? "-"}:${r.newLine ?? "-"}`} className="utility-list-row" style={{ background: r.kind === "unchanged" ? undefined : "rgba(234, 179, 8, 0.12)" }}>
            <small>{r.kind === "unchanged" ? "Unchanged" : r.kind === "added" ? "Added" : "Removed"} · {r.oldLine ?? "–"} / {r.newLine ?? "–"}</small>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }}>{r.text || "(blank line)"}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}
