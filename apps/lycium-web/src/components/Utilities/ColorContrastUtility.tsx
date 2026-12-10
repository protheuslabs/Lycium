"use client";

import { useMemo, useState } from "react";
import { computeContrast, generateHarmonyPalette, normalizeHex, type HarmonyMode } from "./colorContrastModel";
import "./studentUtilities.css";

export function ColorContrastUtility() {
  const [fg, setFg] = useState("#0f172a");
  const [bg, setBg] = useState("#f8fafc");
  const [mode, setMode] = useState<HarmonyMode>("analogous");
  const [copied, setCopied] = useState("");

  const safeFg = normalizeHex(fg) ?? "#0f172a";
  const safeBg = normalizeHex(bg) ?? "#f8fafc";

  const report = useMemo(() => computeContrast(safeFg, safeBg), [safeFg, safeBg]);
  const palette = useMemo(() => generateHarmonyPalette(safeFg, mode), [safeFg, mode]);

  const copyCssVars = async () => {
    const lines = [
      `:root {`,
      `  --color-fg: ${safeFg};`,
      `  --color-bg: ${safeBg};`,
      ...palette.map((hex, idx) => `  --color-palette-${idx + 1}: ${hex};`),
      `}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(lines);
      setCopied("Copied CSS variables!");
    } catch {
      setCopied("Clipboard unavailable.");
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Foreground (Text)</span>
          <div className="utility-row-actions">
            <input type="color" aria-label="Foreground color picker" value={safeFg} onChange={e => setFg(e.target.value)} style={{ width: 46, padding: 2 }} />
            <input aria-label="Foreground hex" value={fg} onChange={e => setFg(e.target.value)} />
          </div>
        </label>
        <label className="utility-chem-field">
          <span>Background</span>
          <div className="utility-row-actions">
            <input type="color" aria-label="Background color picker" value={safeBg} onChange={e => setBg(e.target.value)} style={{ width: 46, padding: 2 }} />
            <input aria-label="Background hex" value={bg} onChange={e => setBg(e.target.value)} />
          </div>
        </label>
      </div>

      <div style={{ backgroundColor: safeBg, color: safeFg, padding: 14, borderRadius: 10, border: "1px solid var(--lycium-color-border)" }}>
        <strong style={{ fontSize: "1.05rem" }}>Live Readability Preview ({report.ratio.toFixed(2)}:1)</strong>
        <p style={{ margin: "6px 0 0", fontSize: ".86rem" }}>The quick brown fox jumps over the lazy dog · Body text contrast test for slides &amp; UI.</p>
      </div>

      <div className="utility-data-results">
        <div><span>WCAG Contrast Ratio</span><strong><output aria-live="polite">{report.ratio.toFixed(2)}:1</output></strong></div>
        <div><span>AA Normal (≥ 4.5:1) / AA Large (≥ 3.0:1)</span><strong>{report.aaNormal ? "Pass" : "Fail"} / {report.aaLarge ? "Pass" : "Fail"}</strong></div>
        <div><span>AAA Normal (≥ 7.0:1)</span><strong>{report.aaaNormal ? "Pass" : "Fail"}</strong></div>
      </div>

      <div className="utility-chip-row" role="group" aria-label="Palette harmony">
        {(["analogous", "complementary", "triadic", "split-complementary"] as HarmonyMode[]).map(m => (
          <button key={m} type="button" className="utility-chip" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m}
          </button>
        ))}
        <button type="button" className="utility-chip" onClick={() => { setFg(safeBg); setBg(safeFg); }}>Swap fg/bg</button>
      </div>

      <div className="utility-swatch-grid">
        {palette.map((hex, idx) => (
          <div key={`${hex}-${idx}`} className="utility-swatch-card">
            <div className="utility-swatch-chip" style={{ backgroundColor: hex }} />
            <code>{hex}</code>
          </div>
        ))}
      </div>

      <div className="utility-row-actions">
        <button type="button" className="utility-chem-action" onClick={() => void copyCssVars()}>Copy CSS variables</button>
        {copied && <span role="status" style={{ fontSize: ".78rem" }}>{copied}</span>}
      </div>
    </div>
  );
}
