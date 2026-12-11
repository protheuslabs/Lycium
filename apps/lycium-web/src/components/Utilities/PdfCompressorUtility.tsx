"use client";

import React, { useState } from "react";
import { PDFDocument } from "pdf-lib";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PdfCompressorUtility() {
  const [fileName, setFileName] = useState("");
  const [originalSize, setOriginalSize] = useState<number | null>(null);
  const [compressedSize, setCompressedSize] = useState<number | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setDownloadUrl(null);
    setFileName(file.name);
    setOriginalSize(file.size);

    try {
      const bytes = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const outDoc = await PDFDocument.create();
      const pages = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save({ useObjectStreams: true });
      const blob = new Blob([new Uint8Array(outBytes)], { type: "application/pdf" });
      setCompressedSize(blob.size);
      setDownloadUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to optimize PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Select a PDF to optimize locally</label>
        <input type="file" accept="application/pdf" onChange={handleFile} className="text-sm" />
      </div>

      {busy && <p className="text-sm text-slate-500">Optimizing PDF structure...</p>}
      {error && <p className="text-sm text-rose-500">{error}</p>}

      {downloadUrl && originalSize !== null && compressedSize !== null && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm">
            <div className="font-medium">{fileName}</div>
            <div className="text-xs text-slate-500">
              Original: {formatBytes(originalSize)} → Optimized: {formatBytes(compressedSize)}
            </div>
          </div>
          <a
            href={downloadUrl}
            download={`optimized-${fileName || "document.pdf"}`}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Download PDF
          </a>
        </div>
      )}
    </div>
  );
}
