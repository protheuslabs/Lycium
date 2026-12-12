"use client";

import React, { useState } from "react";

export function FileConverterUtility() {
  const [targetFormat, setTargetFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [outName, setOutName] = useState("converted.png");
  const [error, setError] = useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setDownloadUrl(null);

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setError("Canvas unavailable.");
        return;
      }
      if (targetFormat === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setError("Conversion failed.");
            return;
          }
          const ext = targetFormat.split("/")[1];
          const base = file.name.replace(/\.[^.]+$/, "");
          setOutName(`${base}.${ext}`);
          setDownloadUrl(URL.createObjectURL(blob));
        },
        targetFormat,
        0.92
      );
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setError("Could not load image file.");
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={targetFormat}
          onChange={(e) => setTargetFormat(e.target.value as typeof targetFormat)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="image/png">Convert to PNG</option>
          <option value="image/jpeg">Convert to JPEG</option>
          <option value="image/webp">Convert to WebP</option>
        </select>
        <input type="file" accept="image/*" onChange={handleFile} className="text-sm" />
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {downloadUrl && (
        <a
          href={downloadUrl}
          download={outName}
          className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Download {outName}
        </a>
      )}
    </div>
  );
}
