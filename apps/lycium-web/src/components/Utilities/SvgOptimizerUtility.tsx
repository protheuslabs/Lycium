"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import "./studentUtilities.css";

const SAMPLE_SVG = `<!-- Sample Icon -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#2563eb" />
  <circle cx="32" cy="32" r="16" fill="#ffffff" />
</svg>`;

export function SvgOptimizerUtility() {
  const [svg, setSvg] = useState(SAMPLE_SVG);
  const [copied, setCopied] = useState(false);

  const optimized = useMemo(() => {
    return svg
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\s+/g, " ")
      .replace(/>\s+</g, "><")
      .trim();
  }, [svg]);

  const savedBytes = Math.max(0, svg.length - optimized.length);

  const downloadFavicon = () => {
    const img = new Image();
    const blob = new Blob([optimized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, 64, 64);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "favicon-64x64.png";
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="utility-chemistry">
      <textarea aria-label="SVG input" rows={6} value={svg} onChange={(e) => setSvg(e.target.value)} style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }} />
      <div className="utility-verdict is-pass">Optimized: <strong>{optimized.length} B</strong> (saved {savedBytes} B)</div>
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button
          type="button"
          className="utility-primary-button"
          onClick={async () => {
            try { await navigator.clipboard.writeText(optimized); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* Optional */ }
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied SVG" : "Copy Optimized SVG"}
        </button>
        <button type="button" className="utility-chip" onClick={downloadFavicon}>
          <Download size={13} /> Export 64×64 PNG Favicon
        </button>
      </div>
    </div>
  );
}
