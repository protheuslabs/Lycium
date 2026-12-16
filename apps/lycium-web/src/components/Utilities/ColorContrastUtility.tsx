"use client";

import { useId, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { computeContrast, generateHarmonyPalette, normalizeHex, type HarmonyMode } from "./colorContrastModel";
import "./studentUtilities.css";
import "./colorContrastRefinements.css";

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
    const lines = [":root {", `  --color-fg: ${safeFg};`, `  --color-bg: ${safeBg};`, ...palette.map((hex, idx) => `  --color-palette-${idx + 1}: ${hex};`), "}"].join("\n");
    try { await navigator.clipboard.writeText(lines); setCopied("Copied CSS variables!"); } catch { setCopied("Clipboard unavailable."); }
  };

  const copyContrastReport = async () => {
    if (!report || !safeFg || !safeBg) return;
    const text = [`Foreground ${safeFg} on background ${safeBg}: ${report.ratio.toFixed(2)}:1`, `WCAG AA normal: ${report.aaNormal ? "Pass" : "Fail"}`, `WCAG AA large: ${report.aaLarge ? "Pass" : "Fail"}`, `WCAG AAA normal: ${report.aaaNormal ? "Pass" : "Fail"}`].join("\n");
    try { await navigator.clipboard.writeText(text); setCopied("Copied contrast report."); } catch { setCopied("Clipboard unavailable."); }
  };

  const copySwatch = async (hex: string) => {
    try { await navigator.clipboard.writeText(hex); setCopied(`Copied ${hex}.`); } catch { setCopied("Clipboard unavailable."); }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <div className="utility-chem-field"><span>Foreground (Text)</span><div className="utility-row-actions"><input type="color" aria-label="Foreground color picker" value={safeFg ?? "#0f172a"} onChange={event => { setFg(event.target.value); setCopied(""); }} style={{ width: 46, padding: 2 }}/><input aria-label="Foreground hex" value={fg} aria-invalid={!safeFg} aria-describedby={!safeFg ? validationId : undefined} onChange={event => { setFg(event.target.value); setCopied(""); }}/></div></div>
        <div className="utility-chem-field"><span>Background</span><div className="utility-row-actions"><input type="color" aria-label="Background color picker" value={safeBg ?? "#f8fafc"} onChange={event => { setBg(event.target.value); setCopied(""); }} style={{ width: 46, padding: 2 }}/><input aria-label="Background hex" value={bg} aria-invalid={!safeBg} aria-describedby={!safeBg ? validationId : undefined} onChange={event => { setBg(event.target.value); setCopied(""); }}/></div></div>
      </div>

      {!report && <p id={validationId} role="status">Enter a valid 3- or 6-digit hex color for {!safeFg && !safeBg ? "both colors" : !safeFg ? "the foreground" : "the background"}.</p>}
      {report && safeFg && safeBg && <>
        <div className="contrast-preview" style={{ backgroundColor: safeBg, color: safeFg }}><div className="contrast-preview-heading"><strong>Live readability preview</strong><output aria-live="polite">{report.ratio.toFixed(2)}:1</output></div><p>The quick brown fox jumps over the lazy dog</p><span>Body text contrast sample · {safeFg} on {safeBg}</span></div>
        <div className="contrast-results" aria-label="WCAG contrast results">
          <div className={`contrast-result${report.aaNormal ? " is-pass" : " is-fail"}`}><span>AA · normal text</span><strong>{report.aaNormal ? "Pass" : "Fail"}<small>4.5:1 required</small></strong></div>
          <div className={`contrast-result${report.aaLarge ? " is-pass" : " is-fail"}`}><span>AA · large text</span><strong>{report.aaLarge ? "Pass" : "Fail"}<small>3:1 required</small></strong></div>
          <div className={`contrast-result${report.aaaNormal ? " is-pass" : " is-fail"}`}><span>AAA · normal text</span><strong>{report.aaaNormal ? "Pass" : "Fail"}<small>7:1 required</small></strong></div>
        </div>
      </>}

      <div className="utility-chip-row" role="group" aria-label="Palette harmony">
        {(["analogous", "complementary", "triadic", "split-complementary"] as HarmonyMode[]).map(item => <button key={item} type="button" className="utility-chip" aria-pressed={mode === item} onClick={() => { setMode(item); setCopied(""); }}>{item}</button>)}
        <button type="button" className="utility-chip" disabled={!safeFg || !safeBg} onClick={() => { if (safeFg && safeBg) { setFg(safeBg); setBg(safeFg); setCopied(""); } }}>Swap fg/bg</button>
      </div>

      <div className="utility-swatch-grid">{palette.map((hex, index) => <article key={`${hex}-${index}`} className="contrast-swatch-card"><button type="button" className="contrast-swatch-apply" onClick={() => { setFg(hex); setCopied(""); }} aria-label={`Use ${hex} as foreground color`} aria-pressed={safeFg === hex}><span style={{ backgroundColor: hex }}/><code>{hex}</code><small>Use as text</small></button><button type="button" className="contrast-swatch-copy" onClick={() => void copySwatch(hex)} aria-label={`Copy ${hex}`} title={`Copy ${hex}`}><Copy size={14}/></button></article>)}</div>

      <div className="utility-row-actions"><button type="button" className="utility-chem-action" disabled={!report} onClick={() => void copyCssVars()}>Copy CSS variables</button><button type="button" className="utility-chip" disabled={!report} onClick={() => void copyContrastReport()}>Copy contrast report</button>{copied && <span role="status" style={{ fontSize: ".78rem" }}>{copied}</span>}</div>
    </div>
  );
}
