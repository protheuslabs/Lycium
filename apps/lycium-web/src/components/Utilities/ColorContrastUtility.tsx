"use client";

import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { computeContrast, generateHarmonyPalette, normalizeHex, type HarmonyMode } from "./colorContrastModel";
import "./studentUtilities.css";
import "./colorContrastRefinements.css";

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

  const copyContrastReport = async () => {
    const reportText = [
      `Foreground ${safeFg} on background ${safeBg}: ${report.ratio.toFixed(2)}:1`,
      `WCAG AA normal: ${report.aaNormal ? "Pass" : "Fail"}`,
      `WCAG AA large: ${report.aaLarge ? "Pass" : "Fail"}`,
      `WCAG AAA normal: ${report.aaaNormal ? "Pass" : "Fail"}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied("Copied contrast report.");
    } catch {
      setCopied("Clipboard unavailable.");
    }
  };

  const copySwatch = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(`Copied ${hex}.`);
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

      <div className="contrast-preview" style={{ backgroundColor: safeBg, color: safeFg }}>
        <div className="contrast-preview-heading"><strong>Live readability preview</strong><output aria-live="polite">{report.ratio.toFixed(2)}:1</output></div>
        <p>The quick brown fox jumps over the lazy dog</p>
        <span>Body text contrast sample · {safeFg} on {safeBg}</span>
      </div>

      <div className="contrast-results" aria-label="WCAG contrast results">
        <div className={`contrast-result${report.aaNormal ? " is-pass" : " is-fail"}`}><span>AA · normal text</span><strong>{report.aaNormal ? "Pass" : "Fail"}<small>4.5:1 required</small></strong></div>
        <div className={`contrast-result${report.aaLarge ? " is-pass" : " is-fail"}`}><span>AA · large text</span><strong>{report.aaLarge ? "Pass" : "Fail"}<small>3:1 required</small></strong></div>
        <div className={`contrast-result${report.aaaNormal ? " is-pass" : " is-fail"}`}><span>AAA · normal text</span><strong>{report.aaaNormal ? "Pass" : "Fail"}<small>7:1 required</small></strong></div>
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
          <article key={`${hex}-${idx}`} className="contrast-swatch-card">
            <button type="button" className="contrast-swatch-apply" onClick={() => setFg(hex)} aria-label={`Use ${hex} as foreground color`} aria-pressed={safeFg === hex}>
              <span style={{ backgroundColor: hex }} />
              <code>{hex}</code>
              <small>Use as text</small>
            </button>
            <button type="button" className="contrast-swatch-copy" onClick={() => void copySwatch(hex)} aria-label={`Copy ${hex}`} title={`Copy ${hex}`}><Copy size={14} /></button>
          </article>
        ))}
      </div>

      <div className="utility-row-actions">
        <button type="button" className="utility-chem-action" onClick={() => void copyCssVars()}>Copy CSS variables</button>
        <button type="button" className="utility-chip" onClick={() => void copyContrastReport()}>Copy contrast report</button>
        {copied && <span role="status" style={{ fontSize: ".78rem" }}>{copied}</span>}
      </div>
    </div>
  );
}
