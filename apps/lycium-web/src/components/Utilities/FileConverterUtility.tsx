"use client";

import { useEffect, useState } from "react";
import { Download, FileImage } from "lucide-react";
import { imageConversionDimensions } from "./imageConversionDimensions";

function isHeic(file: File) {
  return /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)(-sequence)?$/i.test(file.type);
}

type ImageFormat = "image/png" | "image/jpeg" | "image/webp";
const extensions: Record<ImageFormat, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function ImageConversion({ heicOnly = false }: { heicOnly?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<ImageFormat>(heicOnly ? "image/jpeg" : "image/png");
  const [quality, setQuality] = useState(0.92);
  const [output, setOutput] = useState<{ url: string; name: string; size: number; width: number; height: number } | null>(null);
  const [maxEdge, setMaxEdge] = useState("original");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (output) URL.revokeObjectURL(output.url); }, [output]);

  const convert = async () => {
    if (!file) return;
    setBusy(true); setError(""); setOutput(null);
    let bitmap: ImageBitmap | undefined;
    let canvas: HTMLCanvasElement | undefined;
    try {
      let source: Blob = file;
      if (isHeic(file)) {
        const { default: heic2any } = await import("heic2any");
        const decoded = await heic2any({ blob: file, toType: "image/png" });
        source = Array.isArray(decoded) ? decoded[0] : decoded;
        if (!source) throw new Error("No image was found in this HEIC file.");
      }
      bitmap = await createImageBitmap(source);
      if (bitmap.width * bitmap.height > 32_000_000) throw new Error("Image exceeds the 32 megapixel conversion limit.");
      canvas = document.createElement("canvas");
      const dimensions = imageConversionDimensions(bitmap.width, bitmap.height, maxEdge);
      canvas.width = dimensions.width; canvas.height = dimensions.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable.");
      if (format === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas!.toBlob((value) => value ? resolve(value) : reject(new Error("Conversion failed.")), format, quality));
      if (blob.type !== format) throw new Error("This browser cannot encode the selected format.");
      setOutput({ url: URL.createObjectURL(blob), name: `${file.name.replace(/\.[^.]+$/, "") || "converted-image"}.${extensions[format]}`, size: blob.size, width: canvas.width, height: canvas.height });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not convert this image."); }
    finally { bitmap?.close(); if (canvas) { canvas.width = 0; canvas.height = 0; } setBusy(false); }
  };

  return <div className="grid gap-4">
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><FileImage size={18}/> {heicOnly ? "Select a HEIC or HEIF photo" : "Select an image or HEIC photo"}</span>
      <small>Local conversion · up to 20 MiB and 32 megapixels · HEIC uses the primary image. Metadata is not retained.</small>
      <input type="file" accept={heicOnly ? ".heic,.heif,image/heic,image/heif" : "image/*,.heic,.heif"} disabled={busy} onChange={(event) => { const next = event.target.files?.[0]; if (next && (!next.size || next.size > 20 * 1024 * 1024)) { setError("Choose a nonempty image up to 20 MiB."); setFile(null); setOutput(null); } else if (next && heicOnly && !isHeic(next)) { setError("Select a HEIC or HEIF photo."); setFile(null); setOutput(null); } else if (next && !isHeic(next) && !next.type.startsWith("image/")) { setError("Select a supported image."); setFile(null); setOutput(null); } else if (next) { setFile(next); if (isHeic(next)) setFormat("image/jpeg"); setOutput(null); setError(""); } event.currentTarget.value = ""; }}/>
      {file && <span className="truncate text-sm">{file.name}</span>}
    </label>
    <div className="grid gap-3 sm:grid-cols-2">
      {!heicOnly && <label className="grid gap-1 text-sm">Output format
        <select value={format} disabled={busy} onChange={(event) => { setFormat(event.target.value as ImageFormat); setOutput(null); }} className="rounded-lg border bg-transparent p-2">
          <option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option>
        </select>
      </label>}
      <label className="grid gap-1 text-sm">Maximum image edge
        <select value={maxEdge} disabled={busy} onChange={event => { setMaxEdge(event.target.value); setOutput(null); }} className="rounded-lg border bg-transparent p-2">
          <option value="original">Original dimensions</option><option value="2048">2048 px</option><option value="1280">1280 px</option><option value="640">640 px</option>
        </select>
      </label>
      {format !== "image/png" && <label className="grid gap-1 text-sm">Quality: {Math.round(quality * 100)}%
        <input type="range" min=".1" max="1" step=".05" value={quality} disabled={busy} onChange={(event) => { setQuality(Number(event.target.value)); setOutput(null); }}/>
      </label>}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={!file || busy} onClick={() => void convert()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Converting…" : "Convert image"}</button>
      {output && <span role="status">{output.width} × {output.height} px</span>}
      {output && <a href={output.url} download={output.name} className="inline-flex items-center gap-1 text-sm"><Download size={16}/> Download ({(output.size / 1024).toFixed(1)} KB)</a>}
    </div>
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
  </div>;
}

export function FileConverterUtility() {
  return <ImageConversion/>;
}

export function HeicToJpgUtility() {
  return <ImageConversion heicOnly/>;
}
