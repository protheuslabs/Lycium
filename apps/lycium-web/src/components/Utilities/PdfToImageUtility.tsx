"use client";

import React, { useState } from "react";

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
}

export function PdfToImageUtility() {
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setPages([]);

    try {
      const pdfjs = await import("pdfjs-dist");
      if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      }
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjs.getDocument({ data }).promise;
      const maxPages = Math.min(doc.numPages, 20);
      const rendered: RenderedPage[] = [];

      for (let i = 1; i <= maxPages; i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas } as Parameters<typeof page.render>[0]).promise;
        rendered.push({ pageNumber: i, dataUrl: canvas.toDataURL("image/png") });
      }
      setPages(rendered);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to render PDF pages.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Select a PDF to render pages as PNG (up to 20 pages)</label>
        <input type="file" accept="application/pdf" onChange={handleFile} className="text-sm" />
      </div>

      {busy && <p className="text-sm text-slate-500">Rendering PDF pages locally...</p>}
      {error && <p className="text-sm text-rose-500">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((p) => (
          <div key={p.pageNumber} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <img src={p.dataUrl} alt={`Page ${p.pageNumber}`} className="w-full rounded border border-slate-200 dark:border-slate-800" />
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Page {p.pageNumber}</span>
              <a
                href={p.dataUrl}
                download={`page-${p.pageNumber}.png`}
                className="rounded bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700"
              >
                Download PNG
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
