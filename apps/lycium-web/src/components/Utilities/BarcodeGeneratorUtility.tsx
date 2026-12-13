"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import "./studentUtilities.css";

export function BarcodeGeneratorUtility() {
  const [value, setValue] = useState("LYCIUM-2026");
  const svgRef = useRef<SVGSVGElement>(null);

  const bars = Array.from(value || "0").flatMap((ch, idx) => {
    const code = ch.charCodeAt(0);
    return [1, 2, 4, 8].map((mask, b) => ({
      x: idx * 14 + b * 3,
      w: (code & mask) !== 0 ? 2.4 : 1.1,
    }));
  });

  const width = Math.max(120, bars.length * 3.5 + 24);

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const blob = new Blob([svgRef.current.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barcode.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-field">
        <span>Barcode Value</span>
        <input value={value} maxLength={32} onChange={(e) => setValue(e.target.value)} />
      </label>

      <div style={{ padding: "1rem", background: "#ffffff", borderRadius: 10, display: "grid", placeItems: "center" }}>
        <svg ref={svgRef} viewBox={`0 0 ${width} 80`} style={{ maxWidth: "100%", height: 80 }}>
          <rect width={width} height="80" fill="#ffffff" />
          {bars.map((b, i) => (
            <rect key={i} x={12 + b.x} y="10" width={b.w} height="48" fill="#0f172a" />
          ))}
          <text x={width / 2} y="72" textAnchor="middle" fill="#0f172a" fontSize="11" fontFamily="monospace">
            {value}
          </text>
        </svg>
      </div>

      <button type="button" className="utility-primary-button" onClick={downloadSvg}>
        <Download size={14} /> Download SVG
      </button>
    </div>
  );
}
