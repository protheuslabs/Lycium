"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import "./studentUtilities.css";

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function dimension(value: string) {
  return Math.min(100000, Math.max(1, Math.floor(Number(value) || 1)));
}

export function DesignHelpersUtility() {
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [lockedRatio, setLockedRatio] = useState<number | null>(null);
  const [horizontal, setHorizontal] = useState(0);
  const [inset, setInset] = useState(false);
  const [blur, setBlur] = useState(24);
  const [spread, setSpread] = useState(0);
  const [offset, setOffset] = useState(10);
  const [shadowColor, setShadowColor] = useState("#0f172a");
  const [opacity, setOpacity] = useState(0.18);
  const [copiedCss, setCopiedCss] = useState("");
  const [copyError, setCopyError] = useState(false);

  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const div = gcd(w, h);
  const rgb = [1, 3, 5].map(index => parseInt(shadowColor.slice(index, index + 2), 16)).join(", ");
  const shadowValue = `${inset ? "inset " : ""}${horizontal}px ${offset}px ${blur}px ${spread}px rgba(${rgb}, ${opacity})`;
  const shadowCss = `box-shadow: ${shadowValue};`;
  const copied = copiedCss === shadowCss;
  const ratioCss = `aspect-ratio: ${w / div} / ${h / div};`;
  const copyCss = async (css: string) => {
    try { await navigator.clipboard.writeText(css); setCopiedCss(css); setCopyError(false); }
    catch { setCopiedCss(""); setCopyError(true); }
  };

  const changeDimension = (axis: "width" | "height", value: string) => {
    const amount = dimension(value);
    if (lockedRatio === null) {
      if (axis === "width") setWidth(amount); else setHeight(amount);
      return;
    }
    const ratio = lockedRatio;
    if (axis === "width") {
      const nextWidth = Math.min(amount, Math.max(1, Math.floor(100000 * ratio)));
      setWidth(nextWidth); setHeight(dimension(String(Math.round(nextWidth / ratio))));
    } else {
      const nextHeight = Math.min(amount, Math.max(1, Math.floor(100000 / ratio)));
      setHeight(nextHeight); setWidth(dimension(String(Math.round(nextHeight * ratio))));
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Width (px)</span><input type="number" min={1} max={100000} value={width} onChange={(e) => changeDimension("width", e.target.value)} /></label>
        <label className="utility-chem-field"><span>Height (px)</span><input type="number" min={1} max={100000} value={height} onChange={(e) => changeDimension("height", e.target.value)} /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lockedRatio !== null} onChange={(e) => setLockedRatio(e.target.checked ? w / h : null)}/> Lock aspect ratio</label>
      <div className="utility-verdict is-pass">Aspect ratio: <strong>{w / div}:{h / div}</strong> ({(w / h).toFixed(3)})</div>
      <div className="utility-chip-row" aria-label="Aspect ratio presets">
        {[[16, 9], [4, 3], [1, 1], [9, 16]].map(([x, y]) => <button key={`${x}:${y}`} type="button" className="utility-chip" onClick={() => { setWidth(x! * 100); setHeight(y! * 100); if (lockedRatio !== null) setLockedRatio(x! / y!); }}>{x}:{y}</button>)}
      </div>

      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <input readOnly aria-label="CSS aspect ratio" value={ratioCss} style={{ minWidth: 0, flex: 1, fontFamily: "var(--lycium-font-mono, monospace)" }}/>
        <button type="button" className="utility-chip" onClick={() => void copyCss(ratioCss)}>{copiedCss === ratioCss ? "Ratio copied" : "Copy ratio CSS"}</button>
      </div>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Shadow blur ({blur}px)</span><input type="range" min={0} max={64} value={blur} onChange={(e) => setBlur(Number(e.target.value))} /></label>
        <label className="utility-chem-field"><span>Opacity ({opacity})</span><input type="range" min={0} max={1} step={0.02} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></label>
        <label className="utility-chem-field"><span>Horizontal offset ({horizontal}px)</span><input aria-label="Horizontal shadow offset" type="range" min={-64} max={64} value={horizontal} onChange={e => setHorizontal(Number(e.target.value))}/></label>
        <label className="utility-chem-field"><span>Vertical offset ({offset}px)</span><input type="range" min={-32} max={64} value={offset} onChange={e => setOffset(Number(e.target.value))}/></label>
        <label className="utility-chem-field"><span>Spread ({spread}px)</span><input type="range" min={-32} max={64} value={spread} onChange={e => setSpread(Number(e.target.value))}/></label>
        <label className="utility-chem-field"><span>Shadow color</span><input type="color" value={shadowColor} onChange={e => setShadowColor(e.target.value)}/></label>
      </div>

      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inset} onChange={(e) => setInset(e.target.checked)}/> Inset shadow</label>
      <div style={{ padding: "1.5rem", display: "grid", placeItems: "center", background: "var(--lycium-color-surface)", borderRadius: 10 }}>
        <div style={{ width: 140, height: 80, borderRadius: 10, background: "var(--lycium-color-surface-raised)", boxShadow: shadowValue, display: "grid", placeItems: "center", fontSize: "0.78rem" }}>
          Preview
        </div>
      </div>

      <div className="utility-row-actions">
        <input readOnly aria-label="CSS box-shadow" value={shadowCss} style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }} />
        <button
          type="button"
          className="utility-primary-button"
          onClick={() => void copyCss(shadowCss)}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy CSS"}
        </button>
      </div>
      {copyError && <small role="status">Clipboard unavailable. Select and copy the CSS field instead.</small>}
    </div>
  );
}
