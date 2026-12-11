"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import "./studentUtilities.css";

export function PdfImageConverterUtility() {
  const [mode, setMode] = useState<"pdf-to-img" | "img-to-pdf">("pdf-to-img");
  const [images, setImages] = useState<Array<{ page: number; url: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const handlePdfToImages = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setImages([]);
    setStatus("Rendering PDF pages…");
    try {
      const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const limit = Math.min(doc.numPages, 20);
      const rendered: Array<{ page: number; url: string }> = [];
      for (let i = 1; i <= limit; i += 1) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        await page.render({ canvas, viewport: vp }).promise;
        rendered.push({ page: i, url: canvas.toDataURL("image/png") });
      }
      setImages(rendered);
      setStatus(`Rendered ${rendered.length} page(s)${doc.numPages > 20 ? " (first 20)" : ""}.`);
    } catch {
      setStatus("Could not render PDF pages.");
    } finally {
      setBusy(false);
    }
  };

  const handleImagesToPdf = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setBusy(true);
    setStatus("Building PDF…");
    try {
      const pdf = await PDFDocument.create();
      for (const file of Array.from(fileList)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const embedded = file.type.includes("png") ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const page = pdf.addPage([embedded.width, embedded.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      }
      const out = await pdf.save();
      const blob = new Blob([new Uint8Array(out)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "images-combined.pdf";
      a.click();
      URL.revokeObjectURL(url);
      setStatus(`Created PDF from ${fileList.length} image(s).`);
    } catch {
      setStatus("Only PNG and JPEG images can be embedded into PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        <button type="button" className="utility-chip" aria-pressed={mode === "pdf-to-img"} onClick={() => setMode("pdf-to-img")}>PDF → PNG</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "img-to-pdf"} onClick={() => setMode("img-to-pdf")}>Images → PDF</button>
      </div>

      {mode === "pdf-to-img" ? (
        <>
          <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <Upload size={15} /> {busy ? "Rendering…" : "Select PDF"}
            <input type="file" accept="application/pdf,.pdf" hidden disabled={busy} onChange={(e) => void handlePdfToImages(e.target.files?.[0])} />
          </label>
          {images.length > 0 && (
            <div className="utility-swatch-grid">
              {images.map((img) => (
                <div key={img.page} className="utility-swatch-card">
                  <img src={img.url} alt={`Page ${img.page}`} style={{ width: "100%", borderRadius: 4 }} />
                  <a href={img.url} download={`page-${img.page}.png`} className="utility-chip" style={{ textDecoration: "none" }}>
                    <Download size={12} /> Page {img.page}
                  </a>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <Upload size={15} /> {busy ? "Building…" : "Select PNG / JPEG images"}
          <input type="file" accept="image/png,image/jpeg" multiple hidden disabled={busy} onChange={(e) => void handleImagesToPdf(e.target.files)} />
        </label>
      )}
      {status && <small role="status">{status}</small>}
    </div>
  );
}
