"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import "./studentUtilities.css";

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export function DesignHelpersUtility() {
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [blur, setBlur] = useState(24);
  const [spread] = useState(0);
  const [opacity, setOpacity] = useState(0.18);
  const [copied, setCopied] = useState(false);

  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const div = gcd(w, h);
  const shadowCss = `box-shadow: 0 10px ${blur}px ${spread}px rgba(15, 23, 42, ${opacity});`;

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Width (px)</span><input type="number" min={1} value={width} onChange={(e) => setWidth(Number(e.target.value) || 1)} /></label>
        <label className="utility-chem-field"><span>Height (px)</span><input type="number" min={1} value={height} onChange={(e) => setHeight(Number(e.target.value) || 1)} /></label>
      </div>
      <div className="utility-verdict is-pass">Aspect ratio: <strong>{w / div}:{h / div}</strong> ({(w / h).toFixed(3)})</div>

      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Shadow blur ({blur}px)</span><input type="range" min={0} max={64} value={blur} onChange={(e) => setBlur(Number(e.target.value))} /></label>
        <label className="utility-chem-field"><span>Opacity ({opacity})</span><input type="range" min={0.02} max={0.6} step={0.02} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></label>
      </div>

      <div style={{ padding: "1.5rem", display: "grid", placeItems: "center", background: "var(--lycium-color-surface)", borderRadius: 10 }}>
        <div style={{ width: 140, height: 80, borderRadius: 10, background: "var(--lycium-color-surface-raised)", boxShadow: `0 10px ${blur}px ${spread}px rgba(15, 23, 42, ${opacity})`, display: "grid", placeItems: "center", fontSize: "0.78rem" }}>
          Preview
        </div>
      </div>

      <div className="utility-row-actions">
        <input readOnly aria-label="CSS box-shadow" value={shadowCss} style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }} />
        <button
          type="button"
          className="utility-primary-button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(shadowCss);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            } catch { setCopied(false); }
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy CSS"}
        </button>
      </div>
    </div>
  );
}
