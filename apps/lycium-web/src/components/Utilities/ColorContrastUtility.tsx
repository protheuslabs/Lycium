"use client";

import { useId, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { computeContrast, generateHarmonyPalette, normalizeHex, simulateColorVision, suggestAaForeground, type ColorVisionMode, type HarmonyMode } from "./colorContrastModel";
import "./studentUtilities.css";
import "./colorContrastRefinements.css";

export function ColorContrastUtility() {
  const [fg, setFg] = useState("#0f172a");
  const [previewText, setPreviewText] = useState("The quick brown fox jumps over the lazy dog");
  const [bg, setBg] = useState("#f8fafc");
  const [mode, setMode] = useState<HarmonyMode>("analogous");
  const [visionMode, setVisionMode] = useState<ColorVisionMode>("normal");
  const [copied, setCopied] = useState("");

  const validationId = useId();
  const safeFg = normalizeHex(fg);
  const safeBg = normalizeHex(bg);
  const report = useMemo(() => safeFg && safeBg ? computeContrast(safeFg, safeBg) : null, [safeFg, safeBg]);
  const aaSuggestion = useMemo(() => safeFg && safeBg ? suggestAaForeground(safeFg, safeBg) : null, [safeFg, safeBg]);
  const palette = useMemo(() => safeFg ? generateHarmonyPalette(safeFg, mode) : [], [safeFg, mode]);
  const visionModes: Array<{ id: ColorVisionMode; label: string }> = [
    { id: "normal", label: "Normal" },
    { id: "protanopia", label: "Protan" },
    { id: "deuteranopia", label: "Deutan" },
    { id: "tritanopia", label: "Tritan" },
    { id: "grayscale", label: "Grayscale" },
  ];
  const visionLabel = visionModes.find((item) => item.id === visionMode)?.label ?? "Normal";

  const copyCssVars = async () => {
    if (!safeFg || !safeBg) return;
    const lines = [":root {", `  --color-fg: ${safeFg};`, `  --color-bg: ${safeBg};`, ...palette.map((hex, idx) => `  --color-palette-${idx + 1}: ${hex};`), "}"].join("\n");
    try { await navigator.clipboard.writeText(lines); setCopied("Copied CSS variables!"); } catch { setCopied("Clipboard unavailable."); }
  };

  const blackContrast = safeBg ? computeContrast("#000000", safeBg).ratio : 0;
  const whiteContrast = safeBg ? computeContrast("#ffffff", safeBg).ratio : 0;
  const recommended = blackContrast >= whiteContrast ? "#000000" : "#ffffff";
  const copyContrastReport = async () => {
    if (!report || !safeFg || !safeBg) return;
    const text = [`Foreground ${safeFg} on background ${safeBg}: ${report.ratio.toFixed(2)}:1`, `WCAG AA normal: ${report.aaNormal ? "Pass" : "Fail"}`, `WCAG AA large: ${report.aaLarge ? "Pass" : "Fail"}`, `WCAG AAA normal: ${report.aaaNormal ? "Pass" : "Fail"}`, `WCAG AAA large: ${report.aaaLarge ? "Pass" : "Fail"}`, `WCAG AA non-text contrast (3:1): ${report.ratio >= 3 ? "Pass" : "Fail"}`].join("\n");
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

      {safeBg && <button type="button" className="utility-chip" onClick={() => { setFg(recommended); setCopied(""); }}>Use best black/white text · {recommended}</button>}
      {aaSuggestion && <button type="button" className="utility-chip" onClick={() => { setFg(aaSuggestion); setCopied(""); }}>Use nearby AA text · {aaSuggestion}</button>}
      {!report && <p id={validationId} role="status">Enter a valid 3- or 6-digit hex color for {!safeFg && !safeBg ? "both colors" : !safeFg ? "the foreground" : "the background"}.</p>}
      {report && safeFg && safeBg && <>
        <div className="contrast-vision-controls" role="group" aria-label="Color vision preview">
          <div><strong>Color vision preview</strong><span>Approximate simulation; not an accessibility verdict.</span></div>
          <div className="contrast-vision-options">{visionModes.map((item) => <button key={item.id} type="button" aria-pressed={visionMode === item.id} onClick={() => setVisionMode(item.id)}>{item.label}</button>)}</div>
        </div>
        <div className="contrast-preview" data-vision-mode={visionMode} style={{ backgroundColor: simulateColorVision(safeBg, visionMode), color: simulateColorVision(safeFg, visionMode) }}>
          <div className="contrast-preview-heading"><strong>Live readability preview · {visionLabel}</strong><output aria-live="polite">{report.ratio.toFixed(2)}:1 actual</output></div>
          <p>{previewText}</p><span>Preview only. WCAG status cards below use the original selected colors.</span>
        </div>
        <section className="contrast-results" aria-label="WCAG contrast results">
          <div className={`contrast-result${report.aaNormal ? " is-pass" : " is-fail"}`}><span>AA · normal text</span><strong>{report.aaNormal ? "Pass" : "Fail"}<small>4.5:1 required</small></strong></div>
          <div className={`contrast-result${report.aaLarge ? " is-pass" : " is-fail"}`}><span>AA · large text</span><strong>{report.aaLarge ? "Pass" : "Fail"}<small>3:1 required</small></strong></div>
          <div className={`contrast-result${report.aaaNormal ? " is-pass" : " is-fail"}`}><span>AAA · normal text</span><strong>{report.aaaNormal ? "Pass" : "Fail"}<small>7:1 required</small></strong></div>
          <div className={`contrast-result${report.aaaLarge ? " is-pass" : " is-fail"}`}><span>AAA · large text</span><strong>{report.aaaLarge ? "Pass" : "Fail"}<small>4.5:1 required</small></strong></div>
          <div className={`contrast-result${report.ratio >= 3 ? " is-pass" : " is-fail"}`}><span>AA · non-text objects &amp; controls</span><strong>{report.ratio >= 3 ? "Pass" : "Fail"}<small>3:1 required</small></strong></div>
        </section>
        <small>Non-text contrast evaluates only this selected color pair; check all adjacent colors and required control states in your actual design.</small>
      </>}

      <div className="utility-chip-row" role="group" aria-label="Palette harmony">
        {(["analogous", "complementary", "triadic", "split-complementary"] as HarmonyMode[]).map(item => <button key={item} type="button" className="utility-chip" aria-pressed={mode === item} onClick={() => { setMode(item); setCopied(""); }}>{item}</button>)}
        <button type="button" className="utility-chip" disabled={!safeFg || !safeBg} onClick={() => { if (safeFg && safeBg) { setFg(safeBg); setBg(safeFg); setCopied(""); } }}>Swap fg/bg</button>
      </div>

      <label className="utility-chem-field"><span>Preview text</span><input value={previewText} onChange={e => setPreviewText(e.target.value)}/></label>
      <div className="utility-swatch-grid" aria-label={`Palette colors · ${visionLabel} preview`}>{palette.map((hex, index) => <article key={`${hex}-${index}`} className="contrast-swatch-card"><button type="button" className="contrast-swatch-apply" onClick={() => { setFg(hex); setCopied(""); }} aria-label={`Use ${hex} as foreground color`} aria-pressed={safeFg === hex}><span className="contrast-swatch-pair"><span style={{ backgroundColor: hex }}/>{visionMode !== "normal" && <span style={{ backgroundColor: simulateColorVision(hex, visionMode) }}/>}</span><code>{hex}</code><small>{visionMode === "normal" ? "Original color" : `Original → ${visionLabel}`}</small></button><button type="button" className="contrast-swatch-copy" onClick={() => void copySwatch(hex)} aria-label={`Copy ${hex}`} title={`Copy ${hex}`}><Copy size={14}/></button></article>)}</div>

      <div className="utility-row-actions"><button type="button" className="utility-chem-action" disabled={!report} onClick={() => void copyCssVars()}>Copy CSS variables</button><button type="button" className="utility-chip" disabled={!report} onClick={() => void copyContrastReport()}>Copy contrast report</button>{copied && <span role="status" style={{ fontSize: ".78rem" }}>{copied}</span>}</div>
    </div>
  );
}
