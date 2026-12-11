"use client";

import React, { useState } from "react";
import { PDFDocument } from "pdf-lib";

function parsePageRanges(input: string, maxPages: number): number[] {
  const indices = new Set<number>();
  for (const part of input.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [a, b] = trimmed.split("-").map((n) => parseInt(n.trim(), 10));
      if (!Number.isNaN(a) && !Number.isNaN(b)) {
        const start = Math.max(1, Math.min(a, b));
        const end = Math.min(maxPages, Math.max(a, b));
        for (let i = start; i <= end; i++) indices.add(i - 1);
      }
    } else {
      const p = parseInt(trimmed, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= maxPages) indices.add(p - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export function PdfExtractorUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [ranges, setRanges] = useState("1");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setDownloadUrl(null);
    setError(null);
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      setPageCount(doc.getPageCount());
      setRanges(`1-${Math.min(doc.getPageCount(), 3)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read PDF.");
    }
  };

  const extract = async () => {
    if (!file) return;
    setError(null);
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const selected = parsePageRanges(ranges, src.getPageCount());
      if (selected.length === 0) {
        setError("No valid pages selected.");
        return;
      }
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, selected);
      copied.forEach((p) => out.addPage(p));
      const bytes = await out.save();
      setDownloadUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Select PDF</label>
        <input type="file" accept="application/pdf" onChange={handleFile} className="text-sm" />
        {pageCount > 0 && <p className="mt-2 text-xs text-slate-500">Total pages: {pageCount}</p>}
      </div>

      {pageCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={ranges}
            onChange={(e) => setRanges(e.target.value)}
            placeholder="e.g. 1-3, 5"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="button"
            onClick={extract}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Extract Pages
          </button>
        </div>
      )}

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {downloadUrl && (
        <a
          href={downloadUrl}
          download={`extracted-${file?.name || "pages.pdf"}`}
          className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Download Extracted PDF
        </a>
      )}
    </div>
  );
}
