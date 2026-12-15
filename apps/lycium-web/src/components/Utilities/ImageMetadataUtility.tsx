"use client";

import { useEffect, useState } from "react";
import { Download, Upload, Copy, Check } from "lucide-react";
import { aspectRatioLabel, MAX_IMAGE_METADATA_PIXELS, validateImageSelection } from "./imageMetadataModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

export function ImageMetadataUtility() {
  const [info, setInfo] = useState<{ name: string; type: string; size: number; width: number; height: number; cleanUrl: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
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

  return (
    <div className="utility-chemistry image-metadata-workspace">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select Image
        <input type="file" accept="image/*" aria-label="Select image" hidden disabled={busy} onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>
      {busy && <p role="status">Inspecting locally…</p>}
      {error && <p role="alert">{error}</p>}

      {info && (
        <>
          <div className="image-metadata-preview"><img src={info.cleanUrl} alt="Metadata-free preview"/><div className="utility-data-results"><div><span>Dimensions</span><strong>{info.width} × {info.height} px</strong></div><div><span>Aspect ratio</span><strong>{aspectRatioLabel(info.width, info.height)}</strong></div><div><span>Original size / type</span><strong>{(info.size / 1024).toFixed(1)} KB · {info.type}</strong></div></div></div>
          <button type="button" className="utility-chip" onClick={() => void copyMetadata()}>{copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? "Metadata copied" : "Copy metadata JSON"}</button>
          <a href={info.cleanUrl} download={`${info.name.replace(/\.[^.]+$/, "")}-clean.png`} className="utility-primary-button" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Download size={14} /> Download Metadata-Free PNG
          </a>
        </>
      )}
    </div>
  );
}
