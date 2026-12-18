"use client";

import { UtilityDownloadButton, safeUtilityCsv } from "./UtilityDownloadButton";

import { useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import "./studentUtilities.css";

const SAMPLE_DATA = `Week 1, 42
Week 2, 58
Week 3, 51
Week 4, 74
Week 5, 89`;

export function ChartBuilderUtility() {
  const [title, setTitle] = useState("Weekly Study Minutes");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [raw, setRaw] = useState(SAMPLE_DATA);
  const [color, setColor] = useState("#2563eb");
  const svgRef = useRef<SVGSVGElement>(null);

  const points = useMemo(() => {
    return raw
      .split(/\r?\n/)
      .map((line) => line.split(","))
      .filter((parts) => parts.length >= 2 && Number.isFinite(Number(parts[1]?.trim())))
      .map((parts) => ({ label: parts[0]!.trim(), value: Number(parts[1]!.trim()) }));
  }, [raw]);

  const maxVal = Math.max(1, ...points.map((p) => p.value));

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const blob = new Blob([svgRef.current.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chart.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions"><UtilityDownloadButton label="Download chart data" filename="chart-data.csv" text={points.length ? safeUtilityCsv([["Label", "Value"], ...points.map(p => [p.label, String(p.value)])]) : ""} type="text/csv;charset=utf-8"/></div>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Chart title</span><input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="utility-chem-field">
          <span>Type</span>
          <select value={chartType} onChange={(e) => setChartType(e.target.value as "bar" | "line")}>
            <option value="bar">Bar chart</option>
            <option value="line">Line chart</option>
          </select>
        </label>
        <label className="utility-chem-field"><span>Color</span><input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
      </div>

      <label className="utility-chem-field">
        <span>Data (Label, Value per line)</span>
        <textarea rows={4} value={raw} onChange={(e) => setRaw(e.target.value)} />
      </label>

      {points.length > 0 && (
        <>
          <svg ref={svgRef} viewBox="0 0 420 200" style={{ width: "100%", background: "var(--lycium-color-surface)", borderRadius: 10, border: "1px solid var(--lycium-color-border)" }}>
            <text x="210" y="20" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">{title}</text>
            {chartType === "bar" ? (
              points.map((p, idx) => {
                const slotW = 360 / points.length;
                const barW = Math.max(12, slotW * 0.6);
                const h = (p.value / maxVal) * 120;
                const x = 35 + idx * slotW + (slotW - barW) / 2;
                const y = 160 - h;
                return (
                  <g key={idx}>
                    <rect x={x} y={y} width={barW} height={h} rx="4" fill={color} />
                    <text x={x + barW / 2} y="178" textAnchor="middle" fill="currentColor" fontSize="9">{p.label}</text>
                  </g>
                );
              })
            ) : (
              <polyline
                fill="none"
                stroke={color}
                strokeWidth="3"
                points={points
                  .map((p, idx) => {
                    const x = 40 + (idx / Math.max(1, points.length - 1)) * 340;
                    const y = 160 - (p.value / maxVal) * 120;
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />
            )}
          </svg>
          <button type="button" className="utility-primary-button" onClick={downloadSvg}>
            <Download size={14} /> Export SVG
          </button>
        </>
      )}
    </div>
  );
}
