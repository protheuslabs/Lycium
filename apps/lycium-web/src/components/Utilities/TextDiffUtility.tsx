"use client";

import { useMemo, useState } from "react";
import "./studentUtilities.css";

export function TextDiffUtility() {
  const [left, setLeft] = useState("Line 1: Alpha\nLine 2: Beta\nLine 3: Gamma");
  const [right, setRight] = useState("Line 1: Alpha\nLine 2: Beta Updated\nLine 3: Gamma\nLine 4: Delta");

  const diffRows = useMemo(() => {
    const a = left.split("\n");
    const b = right.split("\n");
    const len = Math.max(a.length, b.length);
    return Array.from({ length: len }, (_, i) => ({
      line: i + 1,
      a: a[i] ?? "",
      b: b[i] ?? "",
      same: (a[i] ?? "") === (b[i] ?? ""),
    }));
  }, [left, right]);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Original</span><textarea rows={5} value={left} onChange={(e) => setLeft(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Modified</span><textarea rows={5} value={right} onChange={(e) => setRight(e.target.value)} /></label>
      </div>
      <div className="utility-list-card">
        {diffRows.map((r) => (
          <div key={r.line} className="utility-list-row" style={{ background: r.same ? undefined : "rgba(234, 179, 8, 0.12)" }}>
            <small style={{ width: 24, opacity: 0.6 }}>{r.line}</small>
            <span style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }}>
              {r.same ? r.a : `${r.a}  →  ${r.b}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
