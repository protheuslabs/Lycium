"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { inspectPdfBytes, parsePageRanges, splitPdfDocument } from "../../runtime/pdfMutation";
import "./studentUtilities.css";

export function PdfPageExtractorUtility() {
  const [fileInfo, setFileInfo] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [ranges, setRanges] = useState("1-2");
  const [status, setStatus] = useState("");

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfBytes(bytes, file.name);
      setFileInfo({ name: file.name, bytes, pages: info.pageCount });
      setStatus(`Loaded ${file.name} (${info.pageCount} pages).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not read PDF.");
    }
  };

  const extract = async () => {
    if (!fileInfo) return;
    try {
      const indices = parsePageRanges(ranges, fileInfo.pages);
      if (!indices.length) { setStatus("No valid pages in range."); return; }
      const [out] = await splitPdfDocument(
        { name: fileInfo.name, bytes: fileInfo.bytes, allowUnsignedDerivative: true },
        [{ label: "extracted.pdf", pageIndices: indices }],
      );
      if (!out) return;
      const blob = new Blob([new Uint8Array(out.bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileInfo.name.replace(/\.pdf$/i, "")}-extracted.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus(`Extracted ${indices.length} page(s).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Extraction failed.");
    }
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select PDF
        <input type="file" accept="application/pdf,.pdf" hidden onChange={(e) => void handleUpload(e.target.files?.[0])} />
      </label>

      {fileInfo && (
        <>
          <label className="utility-chem-field">
            <span>Pages to extract (e.g. 1-3, 5)</span>
            <input value={ranges} onChange={(e) => setRanges(e.target.value)} />
          </label>
          <button type="button" className="utility-primary-button" onClick={() => void extract()}>
            <Download size={14} /> Extract Pages
          </button>
        </>
      )}
      {status && <small role="status">{status}</small>}
    </div>
  );
}
