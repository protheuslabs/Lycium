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
  const [shadow, setShadow] = useState(true);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadVersion = useRef(0);
  const [sourceName, setSourceName] = useState("screenshot");
  const [loading, setLoading] = useState(false);

  const loadFile = (file: File | undefined) => {
    if (!file) return;
    const version = ++loadVersion.current;
    if (!file.type.startsWith("image/")) { setLoading(false); setError("Choose an image file."); return; }
    if (!file.size || file.size > 20 * 1024 * 1024) { setLoading(false); setError("Choose a nonempty image up to 20 MiB."); return; }
    setLoading(true); setError("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (version !== loadVersion.current) { URL.revokeObjectURL(url); return; }
      setLoading(false);
      if ((img.naturalWidth + 240) * (img.naturalHeight + 240) > 24_000_000 || img.naturalWidth + 240 > 8192 || img.naturalHeight + 240 > 8192) {
        setError("Choose an image whose padded dimensions remain under 24 megapixels and 8,192 pixels per side."); URL.revokeObjectURL(url); return;
      }
      setError("");
      setImgEl(img);
      setSourceName(file.name.replace(/\.[^.]+$/, "") || "screenshot");
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { if (version === loadVersion.current) { setLoading(false); setError("Could not read this image."); } URL.revokeObjectURL(url); };
    img.src = url;
  };

  useEffect(() => () => { loadVersion.current++; }, []);

  const clearImage = () => {
    loadVersion.current++;
    setImgEl(null); setLoading(false); setError(""); setSourceName("screenshot");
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
    if (shadow) {
      ctx.shadowColor = "rgba(15, 23, 42, 0.35)";
      ctx.shadowBlur = 32; ctx.shadowOffsetY = 14;
      ctx.beginPath(); ctx.roundRect(padding, padding, imgEl.naturalWidth, imgEl.naturalHeight, radius);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    ctx.beginPath();
    ctx.roundRect(padding, padding, imgEl.naturalWidth, imgEl.naturalHeight, radius);
    ctx.clip();
    ctx.drawImage(imgEl, padding, padding);
    ctx.restore();
  }, [imgEl, bgIndex, padding, radius, shadow]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(blob => {
      if (!blob) { setError("This browser could not encode the image. Try a smaller screenshot."); return; }
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `${sourceName}-styled.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  return (
    <div className="utility-chemistry" onPaste={event => {
      const pasted = Array.from(event.clipboardData.files).find(file => file.type.startsWith("image/"));
      if (pasted) { event.preventDefault(); loadFile(pasted); }
    }}>
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Upload screenshot
        <input type="file" accept="image/*" hidden onChange={(e) => { loadFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>

      <p className="text-sm">Upload an image (up to 20 MiB), or paste a screenshot while this tool has focus.</p>
      {(imgEl || loading) && <button type="button" className="utility-chip" onClick={clearImage}>Clear screenshot</button>}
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
      <label className="utility-inline-check"><input type="checkbox" checked={shadow} onChange={event => setShadow(event.target.checked)}/> Add drop shadow</label>
      {error && <p role="alert">{error}</p>}

      {imgEl && (
        <>
          <p role="status">{loading ? "Loading image…" : `Output: ${imgEl.naturalWidth + padding * 2} × ${imgEl.naturalHeight + padding * 2} px`}</p>
          <canvas aria-label="Styled screenshot preview" ref={canvasRef} style={{ width: "100%", borderRadius: 10, border: "1px solid var(--lycium-color-border)" }} />
          <button type="button" className="utility-primary-button" disabled={loading} onClick={downloadPng}>
            <Download size={14} /> Export PNG
          </button>
        </>
      )}
    </div>
  );
}
