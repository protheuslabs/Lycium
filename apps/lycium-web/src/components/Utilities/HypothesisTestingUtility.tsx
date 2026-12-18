"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useState } from "react";
import { OneWayAnovaPanel } from "./OneWayAnovaPanel";
import { runHypothesisTest, type HypothesisTestKind, type TailMode } from "./hypothesisTestModel";
import "./utilityVisuals.css";
import "./studentUtilities.css";

function HypothesisChart({ curve, stat, criticalLow, criticalHigh }: {
  curve: { xMin: number; xMax: number; yMax: number; points: Array<{ x: number; y: number; rejected: boolean }> };
  stat: number;
  criticalLow: number | null;
  criticalHigh: number | null;
}) {
  const width = 460;
  const height = 160;
  const padX = 28;
  const padTop = 14;
  const padBot = 24;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBot;
  const baseY = padTop + plotH;
  const mapX = (x: number) => padX + ((x - curve.xMin) / (curve.xMax - curve.xMin || 1)) * plotW;
  const mapY = (y: number) => baseY - (y / (curve.yMax || 1)) * plotH;

  const linePath = curve.points
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
    .join(" ");

  const buildRegionPath = (pts: typeof curve.points) => {
    if (pts.length < 2) return "";
    return `M${mapX(pts[0]!.x).toFixed(1)},${baseY} ${pts.map(p => `L${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(" ")} L${mapX(pts[pts.length - 1]!.x).toFixed(1)},${baseY} Z`;
  };

  const leftReject = criticalLow === null ? [] : curve.points.filter(p => p.x <= criticalLow);
  const rightReject = criticalHigh === null ? [] : curve.points.filter(p => p.x >= criticalHigh);
  const clampedStat = Math.max(curve.xMin, Math.min(curve.xMax, stat));
  const statX = mapX(clampedStat);

  return (
    <figure className="utility-diagram-card">
      <figcaption>Sampling distribution &amp; shaded rejection region(s)</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Hypothesis test sampling distribution with shaded rejection region">
        <line x1={padX} y1={baseY} x2={width - padX} y2={baseY} className="utility-diagram-axis" />
        {leftReject.length > 1 && <path d={buildRegionPath(leftReject)} fill="color-mix(in srgb, #ef4444 34%, transparent)" />}
        {rightReject.length > 1 && <path d={buildRegionPath(rightReject)} fill="color-mix(in srgb, #ef4444 34%, transparent)" />}
        <path d={linePath} fill="none" stroke="var(--lycium-color-accent)" strokeWidth="2.2" />
        <line x1={statX} y1={padTop} x2={statX} y2={baseY} stroke="#10b981" strokeWidth="2" strokeDasharray="4 3" />
        <text x={Math.min(width - padX - 24, Math.max(padX + 24, statX))} y={11} textAnchor="middle" className="utility-diagram-label">
          stat = {stat.toFixed(2)}
        </text>
      </svg>
    </figure>
  );
}

export function HypothesisTestingUtility() {
  const [kind, setKind] = useState<HypothesisTestKind>("one-sample-t");
  const [tail, setTail] = useState<TailMode>("two-sided");
  const [alpha, setAlpha] = useState(0.05);
  const [sampleMean, setSampleMean] = useState("104.2");
  const [nullMean, setNullMean] = useState("100");
  const [sampleSd, setSampleSd] = useState("12");
  const [sampleSize, setSampleSize] = useState("30");
  const [mean1, setMean1] = useState("78");
  const [sd1, setSd1] = useState("9.5");
  const [n1, setN1] = useState("24");
  const [mean2, setMean2] = useState("72");
  const [sd2, setSd2] = useState("10.2");
  const [n2, setN2] = useState("26");
  const [successes, setSuccesses] = useState("64");
  const [trials, setTrials] = useState("100");
  const [nullProportion, setNullProportion] = useState("0.5");
  const [observedText, setObservedText] = useState("30, 22, 18, 30");
  const [expectedText, setExpectedText] = useState("25, 25, 25, 25");

  let result: ReturnType<typeof runHypothesisTest> | null = null;
  let error = "";
  try {
    result = runHypothesisTest({
      kind,
      tail: kind === "chi-square-gof" ? "greater" : tail,
      alpha,
      sampleMean: Number(sampleMean),
      nullMean: Number(nullMean),
      sampleSd: Number(sampleSd),
      sampleSize: Number(sampleSize),
      mean1: Number(mean1),
      sd1: Number(sd1),
      n1: Number(n1),
      mean2: Number(mean2),
      sd2: Number(sd2),
      n2: Number(n2),
      successes: Number(successes),
      trials: Number(trials),
      nullProportion: Number(nullProportion),
      observedCounts: observedText.split(",").map(s => s.trim()).filter(Boolean).map(Number),
      expectedCounts: expectedText.split(",").map(s => s.trim()).filter(Boolean).map(Number),
    });
  } catch (err) {
    error = err instanceof Error ? err.message : "Check hypothesis test inputs.";
  }

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy test conclusion" text={result ? ` ${result.statisticLabel} = ${result.statistic}, p = ${result.pValue}, α = ${result.alpha}\n${result.summary}`.trim() : ""}/></div>
      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Statistical test</span>
          <select aria-label="Statistical test" value={kind} onChange={e => setKind(e.target.value as HypothesisTestKind)}>
            <option value="one-sample-t">One-sample t-test</option>
            <option value="one-sample-z">One-sample z-test</option>
            <option value="two-sample-t">Two-sample Welch t-test</option>
            <option value="proportion-z">One-proportion z-test</option>
            <option value="chi-square-gof">Chi-square Goodness-of-Fit</option>
          </select>
        </label>
        <label className="utility-chem-field">
          <span>Significance level (α)</span>
          <select aria-label="Significance level" value={alpha} onChange={e => setAlpha(Number(e.target.value))}>
            <option value={0.1}>α = 0.10 (90% CI)</option>
            <option value={0.05}>α = 0.05 (95% CI)</option>
            <option value={0.01}>α = 0.01 (99% CI)</option>
            <option value={0.001}>α = 0.001 (99.9% CI)</option>
          </select>
        </label>
      </div>

      {kind !== "chi-square-gof" && (
        <div className="utility-chip-row" role="group" aria-label="Alternative hypothesis tail">
          {(["two-sided", "less", "greater"] as TailMode[]).map(mode => (
            <button key={mode} type="button" className="utility-chip" aria-pressed={tail === mode} onClick={() => setTail(mode)}>
              {mode === "two-sided" ? "Two-tailed (≠)" : mode === "less" ? "Left-tailed (<)" : "Right-tailed (>)"}
            </button>
          ))}
        </div>
      )}

      {(kind === "one-sample-t" || kind === "one-sample-z") && (
        <div className="utility-chem-grid">
          <label className="utility-chem-field"><span>Sample mean (x̄)</span><input inputMode="decimal" value={sampleMean} onChange={e => setSampleMean(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Null mean (μ₀)</span><input inputMode="decimal" value={nullMean} onChange={e => setNullMean(e.target.value)} /></label>
          <label className="utility-chem-field"><span>{kind === "one-sample-z" ? "Population σ" : "Sample SD (s)"}</span><input inputMode="decimal" value={sampleSd} onChange={e => setSampleSd(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Sample size (n)</span><input inputMode="numeric" value={sampleSize} onChange={e => setSampleSize(e.target.value)} /></label>
        </div>
      )}

      {kind === "two-sample-t" && (
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Group 1 mean (x̄₁)</span><input inputMode="decimal" value={mean1} onChange={e => setMean1(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Group 2 mean (x̄₂)</span><input inputMode="decimal" value={mean2} onChange={e => setMean2(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Group 1 SD (s₁)</span><input inputMode="decimal" value={sd1} onChange={e => setSd1(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Group 2 SD (s₂)</span><input inputMode="decimal" value={sd2} onChange={e => setSd2(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Group 1 size (n₁)</span><input inputMode="numeric" value={n1} onChange={e => setN1(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Group 2 size (n₂)</span><input inputMode="numeric" value={n2} onChange={e => setN2(e.target.value)} /></label>
        </div>
      )}

      {kind === "proportion-z" && (
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Successes (x)</span><input inputMode="numeric" value={successes} onChange={e => setSuccesses(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Trials (n)</span><input inputMode="numeric" value={trials} onChange={e => setTrials(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Null proportion (p₀)</span><input inputMode="decimal" value={nullProportion} onChange={e => setNullProportion(e.target.value)} /></label>
        </div>
      )}

      {kind === "chi-square-gof" && (
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Observed counts (comma-separated)</span><input value={observedText} onChange={e => setObservedText(e.target.value)} /></label>
          <label className="utility-chem-field"><span>Expected counts (comma-separated)</span><input value={expectedText} onChange={e => setExpectedText(e.target.value)} /></label>
        </div>
      )}

      {error && <p role="alert">{error}</p>}

      <OneWayAnovaPanel alpha={alpha}/>
      {result && (
        <>
          <div className={`utility-verdict ${result.rejectNull ? "is-reject" : "is-fail"}`}>
            <output aria-live="polite"><strong>{result.summary}</strong></output>
          </div>
          <div className="utility-data-results">
            <div><span>Test statistic ({result.statisticLabel})</span><strong>{result.statistic.toFixed(4)}{result.df !== undefined ? ` (df = ${result.df.toFixed(2).replace(/\.00$/, "")})` : ""}</strong></div>
            <div><span>p-value</span><strong>{result.pValue < 0.0001 ? result.pValue.toExponential(3) : result.pValue.toFixed(5)}</strong></div>
            {result.confidenceInterval && (
              <div>
                <span>{result.confidenceInterval.levelPercent}% Confidence interval</span>
                <strong>[{result.confidenceInterval.low.toFixed(4)}, {result.confidenceInterval.high.toFixed(4)}]</strong>
              </div>
            )}
          </div>
          <HypothesisChart curve={result.curve} stat={result.statistic} criticalLow={result.criticalLow} criticalHigh={result.criticalHigh} />
        </>
      )}
    </div>
  );
}
