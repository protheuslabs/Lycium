"use client";

import { useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import "./studentUtilities.css";
import { chartScale, lineX, parseChartData } from "./chartBuilderModel";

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

  const { points, error } = useMemo(() => parseChartData(raw), [raw]);
  const { y: scaleY, zero, ticks } = chartScale(points);

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const exportSvg = svgRef.current.cloneNode(true) as SVGSVGElement;
    exportSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    exportSvg.removeAttribute("style");
    for (const node of exportSvg.querySelectorAll('[fill="currentColor"]')) node.setAttribute("fill", "#0f172a");
    for (const node of exportSvg.querySelectorAll('[stroke="currentColor"]')) node.setAttribute("stroke", "#64748b");
    const blob = new Blob([exportSvg.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chart.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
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

      {error && <p role="alert">{error}</p>}
      {!error && !points.length && <p>Enter chart data to preview.</p>}
      {points.length > 0 && (
        <>
          <svg ref={svgRef} role="img" aria-label={title || "Chart preview"} viewBox="0 0 480 200" style={{ width: "100%", background: "var(--lycium-color-surface)", borderRadius: 10, border: "1px solid var(--lycium-color-border)" }}>
            <text x="240" y="20" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">{title}</text>
            <line x1="82" x2="442" y1={zero} y2={zero} stroke="currentColor" opacity=".5" />
            {ticks.map(tick => <g key={tick.y}><line x1="82" x2="442" y1={tick.y} y2={tick.y} stroke="currentColor" opacity=".12"/><text x="76" y={tick.y + 3} textAnchor="end" fill="currentColor" fontSize="9">{tick.label}</text></g>)}
            {chartType === "bar" ? (
              points.map((p, idx) => {
                const slotW = 360 / points.length;
                const barW = slotW * 0.6;
                const h = Math.abs(scaleY(p.value) - zero);
                const x = 82 + idx * slotW + (slotW - barW) / 2;
                const y = Math.min(zero, scaleY(p.value));
                return (
                  <g key={idx}>
                    <rect aria-label={`${p.label}: ${p.value}`} x={x} y={y} width={barW} height={h} rx="4" fill={color} />
                    <text x={x + barW / 2} y="178" textAnchor="middle" fill="currentColor" fontSize="9">{p.label}</text>
                  </g>
                );
              })
            ) : (
              <>
                <polyline fill="none" stroke={color} strokeWidth="3" points={points.map((p, idx) => `${lineX(idx, points.length)},${scaleY(p.value)}`).join(" ")} />
                {points.map((p, idx) => <g key={idx}>
                  <circle aria-label={`${p.label}: ${p.value}`} cx={lineX(idx, points.length)} cy={scaleY(p.value)} r="3.5" fill={color}><title>{p.label}: {p.value}</title></circle>
                  <text x={lineX(idx, points.length)} y="178" textAnchor="middle" fill="currentColor" fontSize="9">{p.label}</text>
                </g>)}
              </>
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
