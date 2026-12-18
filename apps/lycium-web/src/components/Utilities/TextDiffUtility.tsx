"use client";

import "./utilityRefinement.css";

import { useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Check, Copy, Download } from "lucide-react";
import { compareTextLines, formatDiffReport, type TextDiffRow } from "./textDiffModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

export function TextDiffUtility() {
  const [left, setLeft] = useState("Line 1: Alpha\nLine 2: Beta\nLine 3: Gamma");
  const [right, setRight] = useState("Line 1: Alpha\nLine 2: Beta Updated\nLine 3: Gamma\nLine 4: Delta");

  const resultRef = useRef<HTMLDivElement>(null);
  const nextChange = useRef(-1);
  const [changesOnly, setChangesOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const { rows, error } = useMemo(() => {
    try { return { rows: compareTextLines(left, right), error: "" }; }
    catch (cause) { return { rows: [] as TextDiffRow[], error: cause instanceof Error ? cause.message : "Comparison unavailable." }; }
  }, [left, right]);
  const added = rows.filter(r => r.kind === "added").length;
  const removed = rows.filter(r => r.kind === "removed").length;
  const visible = changesOnly ? rows.filter(r => r.kind !== "unchanged") : rows;
  const download = () => {
    const url = URL.createObjectURL(new Blob([formatDiffReport(rows)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "text-diff.txt"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry utility-refined text-diff-workspace">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Original <small>{left ? left.split(/\r\n?|\n/).length : 0} lines</small></span><textarea aria-label="Original text" rows={8} value={left} onChange={(e) => setLeft(e.target.value)} spellCheck={false}/></label>
        <label className="utility-chem-field"><span>Modified <small>{right ? right.split(/\r\n?|\n/).length : 0} lines</small></span><textarea aria-label="Modified text" rows={8} value={right} onChange={(e) => setRight(e.target.value)} spellCheck={false}/></label>
      </div>
      <button type="button" className="utility-chip" disabled={left === right} onClick={() => setRight(left)}>Copy original to modified</button>
      <button type="button" className="utility-chip" onClick={() => { setLeft(right); setRight(left); }}><ArrowLeftRight size={13}/> Swap texts</button>
      {error ? <p role="alert">{error}</p> : <div className="utility-list-card text-diff-results" ref={resultRef}>
        <div className="utility-row-actions" style={{ flexWrap: "wrap" }}><p role="status">{added} added · {removed} removed</p><button type="button" className="utility-chip" disabled={!rows.length} onClick={download}><Download size={13}/> Export</button><button type="button" className="utility-chip" disabled={!rows.length} onClick={() => void navigator.clipboard.writeText(formatDiffReport(rows)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1200); }).catch(() => setCopied(false))}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? "Copied" : "Copy diff report"}</button></div>
        <button type="button" className="utility-chip" disabled={!added && !removed} onClick={() => {
          const changes = resultRef.current?.querySelectorAll<HTMLElement>(".text-diff-row.is-added, .text-diff-row.is-removed");
          if (!changes?.length) return;
          nextChange.current = (nextChange.current + 1) % changes.length;
          changes[nextChange.current]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }}>Next change</button>
        <label className="utility-inline-check"><input type="checkbox" checked={changesOnly} onChange={event => setChangesOnly(event.target.checked)} />Show changes only</label>
        {!visible.length && <p>{left || right ? "No differing lines." : "Enter text to compare."}</p>}
        {visible.map(r => (
          <div key={`${r.oldLine ?? "-"}:${r.newLine ?? "-"}`} className={`utility-list-row text-diff-row is-${r.kind}`}>
            <span className="text-diff-marker" aria-label={r.kind}>{r.kind === "added" ? "+" : r.kind === "removed" ? "−" : "·"}</span><small>{r.oldLine ?? "–"}</small><small>{r.newLine ?? "–"}</small>
            <span className="text-diff-line">{r.text || "(blank line)"}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}
