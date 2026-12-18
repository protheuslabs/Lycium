"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useEffect, useState } from "react";
import { Download, Upload, Copy, Check } from "lucide-react";
import { aspectRatioLabel, MAX_IMAGE_METADATA_PIXELS, validateImageSelection } from "./imageMetadataModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";
import "./imageMetadataRefinements.css";

export function ImageMetadataUtility() {
  const [info, setInfo] = useState<{ name: string; type: string; size: number; width: number; height: number; cleanUrl: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportFormat, setExportFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [exportError, setExportError] = useState("");
  const [dragging, setDragging] = useState(false);
  useEffect(() => () => { if (info?.cleanUrl) URL.revokeObjectURL(info.cleanUrl); }, [info?.cleanUrl]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setInfo(null); setBusy(true);
    try {
      validateImageSelection(file.type, file.size);
      if (typeof createImageBitmap !== "function") throw new Error("This browser cannot decode images locally.");
      const bitmap = await createImageBitmap(file);
      let canvas: HTMLCanvasElement;
      try {
        if (bitmap.width * bitmap.height > MAX_IMAGE_METADATA_PIXELS) throw new Error("Choose an image with 24 megapixels or fewer to avoid excessive browser memory use.");
        canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not create an image canvas in this browser.");
        ctx.drawImage(bitmap, 0, 0);
      } finally { bitmap.close(); }
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Could not export a metadata-free PNG.")), "image/png"));
      const cleanUrl = URL.createObjectURL(blob);
      setInfo({ name: file.name, type: file.type, size: file.size, width: canvas.width, height: canvas.height, cleanUrl });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not inspect the selected image."); }
    finally { setBusy(false); }
  };

  const copyMetadata = async () => { if (!info) return; try { await navigator.clipboard.writeText(JSON.stringify({ name: info.name, type: info.type, sizeBytes: info.size, width: info.width, height: info.height, aspectRatio: aspectRatioLabel(info.width, info.height) }, null, 2)); setCopied(true); window.setTimeout(() => setCopied(false), 1200); } catch { setError("Clipboard access is unavailable; use the PNG export instead."); } };

  const downloadCleanImage = async () => {
    if (!info) return;
    setExportError("");
    try {
      const image = new Image(); image.src = info.cleanUrl; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = info.width; canvas.height = info.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create an image canvas in this browser.");
      if (exportFormat === "jpeg") { context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height); }
      context.drawImage(image, 0, 0);
      const mime = exportFormat === "jpeg" ? "image/jpeg" : `image/${exportFormat}`;
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error(`${exportFormat.toUpperCase()} export is unavailable.`)), mime, 0.92));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${info.name.replace(/\.[^.]+$/, "")}-clean.${exportFormat === "jpeg" ? "jpg" : exportFormat}`; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setExportError(cause instanceof Error ? cause.message : "Could not export the cleaned image."); }
  };

  return (
    <div className="utility-chemistry image-metadata-workspace">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy image details" text={info ? JSON.stringify({ name: info.name, type: info.type, bytes: info.size, width: info.width, height: info.height }, null, 2) : ""}/></div>
      <label
        className={`image-metadata-dropzone${dragging ? " is-dragging" : ""}`}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!busy) void handleFile(event.dataTransfer.files[0]); }}
      >
        <span className="image-metadata-dropzone-icon"><Upload size={18} /></span>
        <span className="image-metadata-dropzone-copy"><strong>{info ? "Replace image" : "Drop an image here or choose a file"}</strong><small>JPEG, PNG, or WebP · processed locally · up to 20 MiB</small></span>
        <span className="utility-chem-action image-metadata-select">Select image</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Select image" hidden disabled={busy} onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>
      {busy && <p role="status">Inspecting locally…</p>}
      {error && <p role="alert">{error}</p>}

      {info && (
        <>
          <section className="image-metadata-preview" aria-label="Image details">
            <div className="image-metadata-artwork"><img src={info.cleanUrl} alt="Metadata-free preview" /></div>
            <div className="image-metadata-details">
              <div className="image-metadata-file-title"><span>Selected image</span><strong title={info.name}>{info.name}</strong></div>
              <div className="utility-data-results"><div><span>Dimensions</span><strong>{info.width} × {info.height} px</strong></div><div><span>Aspect ratio</span><strong>{aspectRatioLabel(info.width, info.height)}</strong></div><div><span>Original file</span><strong>{(info.size / 1024).toFixed(1)} KB · {info.type}</strong></div></div>
              <p className="image-metadata-local-note">The preview is re-encoded in your browser. The selected export contains no source-file metadata.</p>
            </div>
          </section>
          <button type="button" className="utility-chip" onClick={() => void copyMetadata()}>{copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? "Metadata copied" : "Copy metadata JSON"}</button>
          <div className="image-metadata-export"><label>Clean export format<select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as typeof exportFormat)}><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option></select></label><button type="button" className="utility-primary-button" onClick={() => void downloadCleanImage()}><Download size={14} /> Download cleaned image</button></div>
          {exportError && <p role="alert">{exportError}</p>}
        </>
      )}
    </div>
  );
}
