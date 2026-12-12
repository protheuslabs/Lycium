"use client";

import { useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

export type ParticleMetricKey =
  | "pressure2D"
  | "kineticTemperature"
  | "meanSpeed"
  | "totalKineticEnergy"
  | "numberDensity";

export interface ParticleHistorySample {
  elapsed: number;
  pressure2D: number;
  kineticTemperature: number;
  meanSpeed: number;
  totalKineticEnergy: number;
  numberDensity: number;
}

const METRIC_META: Record<ParticleMetricKey, { label: string; color: string; decimals: number }> = {
  pressure2D: { label: "Pressure (2D)", color: "#3b82f6", decimals: 3 },
  kineticTemperature: { label: "Temperature (T)", color: "#ef4444", decimals: 2 },
  meanSpeed: { label: "Mean speed", color: "#10b981", decimals: 2 },
  totalKineticEnergy: { label: "Total KE", color: "#f59e0b", decimals: 1 },
  numberDensity: { label: "Density", color: "#8b5cf6", decimals: 4 },
};

export function appendParticleHistorySample(
  history: readonly ParticleHistorySample[],
  sample: ParticleHistorySample,
  maxSamples = 120,
): ParticleHistorySample[] {
  const last = history.at(-1);
  if (last && Math.abs(last.elapsed - sample.elapsed) < 1e-6) {
    return [...history.slice(0, -1), sample];
  }
  const next = [...history, sample];
  return next.length > maxSamples ? next.slice(next.length - maxSamples) : next;
}

export default function ParticleMeasurementChart({
  samples,
  paused,
  onTogglePause,
  onReset,
}: {
  samples: readonly ParticleHistorySample[];
  paused: boolean;
  onTogglePause: () => void;
  onReset: () => void;
}) {
  const [selectedMetrics, setSelectedMetrics] = useState<ParticleMetricKey[]>(["pressure2D", "kineticTemperature"]);
  const toggleMetric = (key: ParticleMetricKey) => {
    setSelectedMetrics(current => {
      if (current.includes(key)) return current.length > 1 ? current.filter(item => item !== key) : current;
      return [...current, key];
    });
  };

  const w = 640, h = 118, padL = 32, padR = 14, padT = 12, padB = 20;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const firstTime = samples[0]?.elapsed ?? 0;
  const lastTime = samples.at(-1)?.elapsed ?? 0;
  const spanTime = Math.max(0.1, lastTime - firstTime);

  const seriesPaths = selectedMetrics.map(key => {
    const values = samples.map(sample => sample[key]);
    const min = Math.min(0, ...values);
    const max = Math.max(...values, min + 1e-6);
    const span = max - min || 1;
    const path = samples.map((sample, index) => {
      const x = samples.length === 1 ? padL + plotW / 2 : padL + ((sample.elapsed - firstTime) / spanTime) * plotW;
      const y = padT + plotH - ((sample[key] - min) / span) * plotH;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    const latest = samples.at(-1)?.[key] ?? 0;
    return { key, meta: METRIC_META[key], path, latest, min, max };
  });

  return <section className="particle-history-panel" aria-label="Live measurement history chart">
    <div className="particle-history-toolbar">
      <strong>Measurement history</strong>
      <div className="particle-history-metrics" role="group" aria-label="Tracked measurements">
        {(Object.keys(METRIC_META) as ParticleMetricKey[]).map(key => {
          const active = selectedMetrics.includes(key);
          return <button key={key} type="button" aria-pressed={active} onClick={() => toggleMetric(key)}>
            <i style={{ background: METRIC_META[key].color }} aria-hidden="true"/>
            {METRIC_META[key].label}
          </button>;
        })}
      </div>
      <div className="particle-history-actions">
        <button type="button" onClick={onTogglePause} aria-pressed={paused} aria-label={paused ? "Resume chart recording" : "Pause chart recording"}>
          {paused ? <><Play size={12}/> Resume</> : <><Pause size={12}/> Pause</>}
        </button>
        <button type="button" onClick={onReset} aria-label="Reset chart history">
          <RotateCcw size={12}/> Reset
        </button>
      </div>
    </div>
    <svg className="particle-history-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Measurement history from ${firstTime.toFixed(1)}s to ${lastTime.toFixed(1)}s: ${seriesPaths.map(s => `${s.meta.label} ${s.latest.toFixed(s.meta.decimals)}`).join(", ")}.`}>
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} className="particle-history-axis"/>
      <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} className="particle-history-axis"/>
      <line x1={padL} y1={padT + plotH / 2} x2={w - padR} y2={padT + plotH / 2} className="particle-history-grid"/>
      {samples.length >= 2 && seriesPaths.map(series => (
        <path key={series.key} d={series.path} fill="none" stroke={series.meta.color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
      ))}
      <text x={padL} y={h - 4} className="particle-history-label">{firstTime.toFixed(1)}s</text>
      <text x={w - padR} y={h - 4} textAnchor="end" className="particle-history-label">{lastTime.toFixed(1)}s ({samples.length} pts{paused ? " · paused" : ""})</text>
    </svg>
  </section>;
}
