"use client";

import React, { useState } from "react";
import { PDFDocument } from "pdf-lib";

export function ImageToPdfUtility() {
  const [files, setFiles] = useState<File[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    setFiles(list);
    setDownloadUrl(null);
    setError(null);
  };

  const buildPdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const doc = await PDFDocument.create();
      for (const file of files) {
        const bytes = await file.arrayBuffer();
        const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
        const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const pdfBytes = await doc.save();
      setDownloadUrl(URL.createObjectURL(new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert images (use PNG or JPEG).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Select PNG or JPEG images</label>
        <input type="file" accept="image/png,image/jpeg" multiple onChange={handleFiles} className="text-sm" />
        {files.length > 0 && <p className="mt-2 text-xs text-slate-500">{files.length} image(s) selected</p>}
      </div>

      {files.length > 0 && (
        <button
          type="button"
          onClick={buildPdf}
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Creating PDF..." : "Create PDF"}
        </button>
      )}

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {downloadUrl && (
        <a
          href={downloadUrl}
          download="images-combined.pdf"
          className="ml-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Download PDF
        </a>
      )}
    </div>
  );
}
