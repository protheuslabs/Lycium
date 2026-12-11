"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import "./studentUtilities.css";

const GRADIENTS = [
  { label: "Ocean", a: "#2563eb", b: "#06b6d4" },
  { label: "Sunset", a: "#f97316", b: "#ec4899" },
  { label: "Forest", a: "#059669", b: "#10b981" },
  { label: "Midnight", a: "#0f172a", b: "#334155" },
];

export function ScreenshotStudioUtility() {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [bgIndex, setBgIndex] = useState(0);
  const [padding, setPadding] = useState(48);
  const [radius, setRadius] = useState(14);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loadFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgEl) return;
    const w = imgEl.naturalWidth + padding * 2;
    const h = imgEl.naturalHeight + padding * 2;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const g = GRADIENTS[bgIndex]!;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, g.a);
    grad.addColorStop(1, g.b);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.35)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.beginPath();
    ctx.roundRect(padding, padding, imgEl.naturalWidth, imgEl.naturalHeight, radius);
    ctx.clip();
    ctx.drawImage(imgEl, padding, padding);
    ctx.restore();
  }, [imgEl, bgIndex, padding, radius]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "screenshot-studio.png";
    a.click();
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Upload screenshot
        <input type="file" accept="image/*" hidden onChange={(e) => loadFile(e.target.files?.[0])} />
      </label>

      <div className="utility-chip-row">
        {GRADIENTS.map((g, idx) => (
          <button key={g.label} type="button" className="utility-chip" aria-pressed={bgIndex === idx} onClick={() => setBgIndex(idx)}>
            {g.label}
          </button>
        ))}
      </div>

      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Padding ({padding}px)</span><input type="range" min={0} max={120} value={padding} onChange={(e) => setPadding(Number(e.target.value))} /></label>
        <label className="utility-chem-field"><span>Corner radius ({radius}px)</span><input type="range" min={0} max={36} value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></label>
      </div>

      {imgEl && (
        <>
          <canvas ref={canvasRef} style={{ width: "100%", borderRadius: 10, border: "1px solid var(--lycium-color-border)" }} />
          <button type="button" className="utility-primary-button" onClick={downloadPng}>
            <Download size={14} /> Export PNG
          </button>
        </>
      )}
    </div>
  );
}
