"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import "./studentUtilities.css";

export function ImageConverterUtility() {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [width, setWidth] = useState(1200);
  const [format, setFormat] = useState<"image/webp" | "image/jpeg" | "image/png">("image/webp");
  const [quality, setQuality] = useState(0.82);
  const [outSize, setOutSize] = useState<number | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    setFileName(file.name.replace(/\.[^.]+$/, ""));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setWidth(img.naturalWidth);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const exportImage = () => {
    if (!imgEl) return;
    const scale = Math.max(1, width) / imgEl.naturalWidth;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(imgEl.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setOutSize(blob.size);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";
        a.download = `${fileName || "image"}-converted.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      format,
      quality,
    );
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy image settings" text={JSON.stringify({ width, format, quality }, null, 2)}/></div>
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select PNG / JPEG / WebP image
        <input type="file" accept="image/*" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      </label>

      {imgEl && (
        <>
          <div className="utility-subgrid">
            <label className="utility-chem-field"><span>Width (px)</span><input type="number" min={16} max={8000} value={width} onChange={(e) => setWidth(Number(e.target.value) || 100)} /></label>
            <label className="utility-chem-field">
              <span>Format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </label>
            <label className="utility-chem-field">
              <span>Quality ({Math.round(quality * 100)}%)</span>
              <input type="range" min={0.1} max={1} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
            </label>
          </div>
          <button type="button" className="utility-primary-button" onClick={exportImage}>
            <Download size={14} /> Convert &amp; Download
          </button>
          {outSize !== null && <small>Exported size: {(outSize / 1024).toFixed(1)} KB</small>}
        </>
      )}
    </div>
  );
}
