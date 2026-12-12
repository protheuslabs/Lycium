"use client";

import { useState } from "react";
import "./studentUtilities.css";

const VIEWPORTS = [
  { label: "Mobile (390×600)", width: 390, height: 600 },
  { label: "Tablet (768×600)", width: 768, height: 600 },
  { label: "Desktop (1024×600)", width: 1024, height: 600 },
] as const;

export function ResponsivePreviewUtility() {
  const [url, setUrl] = useState("/Lycium/tools");
  const [vpIndex, setVpIndex] = useState(0);
  const vp = VIEWPORTS[vpIndex]!;

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <input aria-label="Preview URL" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1 }} />
        <div className="utility-chip-row">
          {VIEWPORTS.map((v, idx) => (
            <button key={v.label} type="button" className="utility-chip" aria-pressed={vpIndex === idx} onClick={() => setVpIndex(idx)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ overflowX: "auto", padding: "0.75rem", background: "var(--lycium-color-surface)", borderRadius: 10, border: "1px solid var(--lycium-color-border)" }}>
        <iframe
          title="Responsive preview"
          src={url}
          style={{ width: vp.width, height: vp.height, border: "1px solid var(--lycium-color-border)", borderRadius: 8, background: "#ffffff", display: "block", margin: "0 auto" }}
        />
      </div>
    </div>
  );
}
