"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { rejectAnimatedImage, validateImageSelection } from "./imageMetadataModel";
import { resizedImageDimensions } from "./imageConverterModel";
import "./studentUtilities.css";

type Format = "image/webp" | "image/jpeg" | "image/png";

export function ImageConverterUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<{ width: number; height: number } | null>(null);
  const [width, setWidth] = useState("1200");
  const [format, setFormat] = useState<Format>("image/webp");
  const [quality, setQuality] = useState(0.82);
  const [outSize, setOutSize] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  let dimensions: ReturnType<typeof resizedImageDimensions> | null = null;
  let dimensionError = "";
  if (source) {
    try { dimensions = resizedImageDimensions(source.width, source.height, width); }
    catch (cause) { dimensionError = (cause as Error).message; }
  }
  const handleFile = async (next: File | undefined) => {
    if (!next) return;
    setFile(null); setSource(null); setOutSize(null); setError(""); setBusy(true);
    let bitmap: ImageBitmap | undefined;
    try {
      validateImageSelection(next.type, next.size);
      await rejectAnimatedImage(next);
      bitmap = await createImageBitmap(next);
      if (bitmap.width * bitmap.height > 32_000_000) throw new Error("Image exceeds the 32 megapixel conversion limit.");
      setFile(next); setSource({ width: bitmap.width, height: bitmap.height }); setWidth(String(Math.min(8000, bitmap.width)));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not open this image."); }
    finally { bitmap?.close(); setBusy(false); }
  };

  const exportImage = async () => {
    if (!file || !dimensions) return;
    setBusy(true); setError(""); setOutSize(null);
    let bitmap: ImageBitmap | undefined;
    let canvas: HTMLCanvasElement | undefined;
    try {
      bitmap = await createImageBitmap(file);
      canvas = document.createElement("canvas");
      canvas.width = dimensions.width; canvas.height = dimensions.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable.");
      if (format === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas!.toBlob(value => value ? resolve(value) : reject(new Error("Could not encode the image.")), format, quality));
      if (blob.type !== format) throw new Error("This browser cannot encode the selected format.");
      setOutSize(blob.size);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";
      a.download = `${file.name.replace(/\.[^.]+$/, "") || "image"}-converted.${ext}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Conversion failed."); }
    finally { bitmap?.close(); if (canvas) { canvas.width = 0; canvas.height = 0; } setBusy(false); }
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select PNG / JPEG / WebP image
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Select image" hidden disabled={busy} onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>
      <small>Processed locally · still PNG, JPEG or WebP · up to 20 MiB and 32 megapixels · exports without source metadata.</small>
      {busy && <p role="status">Processing image…</p>}
      {file && source && (
        <>
          <small>{file.name} · {source.width} × {source.height} px · {(file.size / 1024).toFixed(1)} KB</small>
          <div className="utility-subgrid">
            <label className="utility-chem-field"><span>Width (px)</span><input type="number" min={1} max={8000} value={width} disabled={busy} onChange={(e) => { setWidth(e.target.value); setOutSize(null); }} /></label>
            <label className="utility-chem-field">
              <span>Format</span>
              <select value={format} disabled={busy} onChange={(e) => { setFormat(e.target.value as Format); setOutSize(null); }}>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </label>
            {format !== "image/png" && <label className="utility-chem-field">
              <span>Quality ({Math.round(quality * 100)}%)</span>
              <input type="range" min={0.1} max={1} step={0.05} value={quality} disabled={busy} onChange={(e) => { setQuality(Number(e.target.value)); setOutSize(null); }} />
            </label>}
          </div>
          {dimensions && <small>Output: {dimensions.width} × {dimensions.height} px{format === "image/jpeg" ? " · transparent areas become white" : ""}</small>}
          {dimensionError && <p role="alert">{dimensionError}</p>}
          <button type="button" className="utility-primary-button" disabled={busy || !dimensions} onClick={() => void exportImage()}>
            <Download size={14} /> Convert &amp; Download
          </button>
          {outSize !== null && <small>Exported size: {(outSize / 1024).toFixed(1)} KB</small>}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
