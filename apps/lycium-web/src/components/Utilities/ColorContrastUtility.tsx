"use client";

import { useId, useMemo, useState } from "react";
import { computeContrast, generateHarmonyPalette, normalizeHex, type HarmonyMode } from "./colorContrastModel";
import "./studentUtilities.css";

export function ColorContrastUtility() {
  const [fg, setFg] = useState("#0f172a");
  const [bg, setBg] = useState("#f8fafc");
  const [mode, setMode] = useState<HarmonyMode>("analogous");
  const [copied, setCopied] = useState("");

  const validationId = useId();
  const safeFg = normalizeHex(fg);
  const safeBg = normalizeHex(bg);
  const report = useMemo(() => safeFg && safeBg ? computeContrast(safeFg, safeBg) : null, [safeFg, safeBg]);
  const palette = useMemo(() => safeFg ? generateHarmonyPalette(safeFg, mode) : [], [safeFg, mode]);

  const copyCssVars = async () => {
    if (!safeFg || !safeBg) return;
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
        <div className="utility-chem-field">
          <span>Foreground (Text)</span>
          <div className="utility-row-actions">
            <input type="color" aria-label="Foreground color picker" value={safeFg ?? "#0f172a"} onChange={e => { setFg(e.target.value); setCopied(""); }} style={{ width: 46, padding: 2 }} />
            <input aria-label="Foreground hex" value={fg} aria-invalid={!safeFg} aria-describedby={!safeFg ? validationId : undefined} onChange={e => { setFg(e.target.value); setCopied(""); }} />
          </div>
        </div>
        <div className="utility-chem-field">
          <span>Background</span>
          <div className="utility-row-actions">
            <input type="color" aria-label="Background color picker" value={safeBg ?? "#f8fafc"} onChange={e => { setBg(e.target.value); setCopied(""); }} style={{ width: 46, padding: 2 }} />
            <input aria-label="Background hex" value={bg} aria-invalid={!safeBg} aria-describedby={!safeBg ? validationId : undefined} onChange={e => { setBg(e.target.value); setCopied(""); }} />
          </div>
        </div>
      </div>

      {!report && <p id={validationId} role="status">Enter a valid 3- or 6-digit hex color for {!safeFg && !safeBg ? "both colors" : !safeFg ? "the foreground" : "the background"}.</p>}
      {report && safeFg && safeBg && <>
      <div style={{ backgroundColor: safeBg, color: safeFg, padding: 14, borderRadius: 10, border: "1px solid var(--lycium-color-border)" }}>
        <strong style={{ fontSize: "1.05rem" }}>Live Readability Preview ({report.ratio.toFixed(2)}:1)</strong>
        <p style={{ margin: "6px 0 0", fontSize: ".86rem" }}>The quick brown fox jumps over the lazy dog · Body text contrast test for slides &amp; UI.</p>
      </div>

      <div className="utility-data-results">
        <div><span>WCAG Contrast Ratio</span><strong><output aria-live="polite">{report.ratio.toFixed(2)}:1</output></strong></div>
        <div><span>AA Normal (≥ 4.5:1) / AA Large (≥ 3.0:1)</span><strong>{report.aaNormal ? "Pass" : "Fail"} / {report.aaLarge ? "Pass" : "Fail"}</strong></div>
        <div><span>AAA Normal (≥ 7.0:1) / AAA Large (≥ 4.5:1)</span><strong>{report.aaaNormal ? "Pass" : "Fail"} / {report.aaaLarge ? "Pass" : "Fail"}</strong></div>
      </div>
      </>}

      <div className="utility-chip-row" role="group" aria-label="Palette harmony">
        {(["analogous", "complementary", "triadic", "split-complementary"] as HarmonyMode[]).map(m => (
          <button key={m} type="button" className="utility-chip" aria-pressed={mode === m} onClick={() => { setMode(m); setCopied(""); }}>
            {m}
          </button>
        ))}
        <button type="button" className="utility-chip" disabled={!safeFg || !safeBg} onClick={() => { if (safeFg && safeBg) { setFg(safeBg); setBg(safeFg); setCopied(""); } }}>Swap fg/bg</button>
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
        <button type="button" className="utility-chem-action" disabled={!report} onClick={() => void copyCssVars()}>Copy CSS variables</button>
        {copied && <span role="status" style={{ fontSize: ".78rem" }}>{copied}</span>}
      </div>
    </div>
  );
}
