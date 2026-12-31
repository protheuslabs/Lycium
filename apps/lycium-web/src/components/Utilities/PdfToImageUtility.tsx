"use client";

import { useEffect, useState } from "react";
import { zipSync } from "fflate";
import { Download, Image as ImageIcon, Upload } from "lucide-react";
import { parsePageRanges } from "../../runtime/pdfMutation";
import "./pdfToImageRefinements.css";

type RenderedPage = { pageNumber: number; url: string; width: number; height: number; bytes: Uint8Array };
const MAX_PDF_BYTES = 100 * 1024 * 1024;
const MAX_RENDER_PAGES = 20;
const MAX_PAGE_PIXELS = 16_000_000;
const MAX_BATCH_PIXELS = 50_000_000;

async function openPdf(file: File) {
  const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
}

export function PdfToImageUtility() {
  const [document, setDocument] = useState<{ file: File; pageCount: number } | null>(null);
  const [range, setRange] = useState("1");
  const [scale, setScale] = useState("1.5");
  const [imageFormat, setImageFormat] = useState<"png" | "jpeg">("png");
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { pages.forEach((page) => URL.revokeObjectURL(page.url)); }, [pages]);

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setDocument(null); setPages([]);
    if (file.size > MAX_PDF_BYTES) { setError("Choose a PDF no larger than 100 MiB."); return; }
    setBusy("Reading PDF…");
    let task: Awaited<ReturnType<typeof openPdf>> | null = null;
    try {
      task = await openPdf(file);
      const pdf = await task.promise;
      setDocument({ file, pageCount: pdf.numPages });
      setRange(pdf.numPages === 1 ? "1" : `1-${Math.min(pdf.numPages, MAX_RENDER_PAGES)}`);
      setPages([]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not read this PDF."); }
    finally { if (task) await task.destroy(); setBusy(""); }
  };

  const renderPages = async () => {
    if (!document) return;
    setError(""); setPages([]); setBusy("Rendering pages…");
    let task: Awaited<ReturnType<typeof openPdf>> | null = null;
    const rendered: RenderedPage[] = [];
    try {
      if (!range.trim()) throw new Error("Enter the pages to render, for example 1-3, 7.");
      const indices = [...new Set(parsePageRanges(range, document.pageCount))];
      if (indices.length > MAX_RENDER_PAGES) throw new Error(`Render at most ${MAX_RENDER_PAGES} pages at a time.`);
      task = await openPdf(document.file);
      const pdf = await task.promise;
      let totalPixels = 0;
      for (const index of indices) {
        const page = await pdf.getPage(index + 1);
        const viewport = page.getViewport({ scale: Number(scale) });
        const width = Math.max(1, Math.ceil(viewport.width));
        const height = Math.max(1, Math.ceil(viewport.height));
        totalPixels += width * height;
        if (width * height > MAX_PAGE_PIXELS || totalPixels > MAX_BATCH_PIXELS) throw new Error("The selected pages exceed the browser image limit. Lower the resolution or select fewer pages.");
        const canvas = window.document.createElement("canvas"); canvas.width = width; canvas.height = height;
        await page.render({ canvas, viewport, background: "white" }).promise;
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Image export failed.")), imageFormat === "png" ? "image/png" : "image/jpeg", 0.9));
        if (blob.type !== (imageFormat === "png" ? "image/png" : "image/jpeg")) throw new Error("The browser cannot export the chosen image format.");
        rendered.push({ pageNumber: index + 1, url: URL.createObjectURL(blob), width, height, bytes: new Uint8Array(await blob.arrayBuffer()) });
        canvas.width = 0; canvas.height = 0; page.cleanup();
      }
      setPages(rendered);
    } catch (cause) {
      rendered.forEach((page) => URL.revokeObjectURL(page.url));
      setError(cause instanceof Error ? cause.message : "Could not render the selected pages.");
    } finally { if (task) await task.destroy(); setBusy(""); }
  };

  const extension = imageFormat === "jpeg" ? "jpg" : "png";
  const formatLabel = imageFormat === "jpeg" ? "JPG" : "PNG";
  return <div className="pdf-image-workspace">
    <label className="pdf-image-upload"><Upload size={17}/><span><strong>{document ? "Replace PDF" : "Choose a PDF"}</strong><small>{document ? `${document.file.name} · ${document.pageCount} pages` : "Processed locally · up to 100 MiB"}</small></span>
      <input type="file" accept="application/pdf,.pdf" aria-label="Select PDF" disabled={!!busy} onChange={(event) => { void loadFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    </label>
    {document && <div className="pdf-image-settings">
      <label>Pages <input value={range} onChange={(event) => { setRange(event.target.value); setPages([]); }} placeholder="1-3, 7" disabled={!!busy}/></label>
      <label>Resolution <select value={scale} onChange={(event) => { setScale(event.target.value); setPages([]); }} disabled={!!busy}><option value="1">Standard</option><option value="1.5">High</option><option value="2">Highest</option></select></label>
      <label>Format <select value={imageFormat} onChange={(event) => { setImageFormat(event.target.value as "png" | "jpeg"); setPages([]); setError(""); }} disabled={!!busy}><option value="png">PNG (lossless)</option><option value="jpeg">JPEG (90% quality)</option></select></label>
      <button type="button" onClick={() => void renderPages()} disabled={!!busy}><ImageIcon size={14}/> Render {formatLabel}s</button>
      <button type="button" onClick={() => { setRange(String(document.pageCount)); setPages([]); setError(""); }} disabled={!!busy}>Last page</button>
      <small>Choose up to {MAX_RENDER_PAGES} pages, for example 1-3, 7.</small>
    </div>}
    {busy && <p role="status">{busy}</p>}
    {error && <p className="pdf-image-error" role="alert">{error}</p>}
    {pages.length > 1 && <button type="button" disabled={!!busy} onClick={() => {
      const entries = Object.fromEntries(pages.map(page => [`page-${page.pageNumber}.${extension}`, page.bytes]));
      const blob = new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: "application/zip" });
      const url = URL.createObjectURL(blob); const link = window.document.createElement("a");
      link.href = url; link.download = `${document?.file.name.replace(/\.pdf$/i, "") || "document"}-images.zip`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>Download all {formatLabel}s (ZIP)</button>}
    <div className="pdf-image-grid">{pages.map((page) => <article key={page.pageNumber} className="pdf-image-card">
      <img src={page.url} alt={`Rendered page ${page.pageNumber}`}/>
      <div><span><strong>Page {page.pageNumber}</strong><small>{page.width} × {page.height} px</small></span>
        <a href={page.url} download={`${document?.file.name.replace(/\.pdf$/i, "") || "document"}-page-${page.pageNumber}.${extension}`}><Download size={13}/> {formatLabel}</a></div>
    </article>)}</div>
  </div>;
}
