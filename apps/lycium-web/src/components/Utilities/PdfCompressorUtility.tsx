"use client";

import { useEffect, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { inspectPdfBytes } from "../../runtime/pdfMutation";
import { formatByteSize } from "./fileChecksumModel";

export function PdfCompressorUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [unchanged, setUnchanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const optimize = async () => {
    if (!file) return;
    setBusy(true); setError(""); setResult(null); setUnchanged(false);
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error("Choose a PDF no larger than 100 MiB.");
      const input = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfBytes(input, file.name);
      if (info.hasDigitalSignatures) throw new Error("This PDF is digitally signed. Optimization would invalidate its signatures; use an unsigned copy.");
      const pdf = await PDFDocument.load(input, { updateMetadata: false });
      const bytes = await pdf.save({ useObjectStreams: true });
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      if (blob.size >= file.size) {
        setUnchanged(true);
        setResult({ url: URL.createObjectURL(file), size: file.size });
      } else setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not optimize this PDF."); }
    finally { setBusy(false); }
  };

  const change = file && result ? (1 - result.size / file.size) * 100 : null;
  return <div className="grid gap-4">
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><FileDown size={18}/> Select a PDF</span>
      <small>Local structural optimization · up to 100 MiB</small>
      <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => {
        const next = event.target.files?.[0];
        if (next) {
          setFile(null); setResult(null); setError(""); setUnchanged(false);
          if (!next.size) setError("Choose a non-empty PDF.");
          else if (next.size > 100 * 1024 * 1024) setError("Choose a PDF no larger than 100 MiB.");
          else setFile(next);
        }
        event.currentTarget.value = "";
      }}/>
    </label>
    <p className="text-sm opacity-75">Rewrites PDF object streams. Embedded images are not recompressed. If optimization cannot reduce the size, the original is retained.</p>
    {file && <div className="grid gap-2 rounded-xl border p-4">
      <strong className="break-all">{file.name}</strong>
      <span className="text-sm">Original: {formatByteSize(file.size)}</span>
      <button type="button" disabled={busy} onClick={() => void optimize()} className="justify-self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Optimizing…" : "Optimize PDF"}</button>
    </div>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
    {file && result && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
      <div className="grid gap-1"><strong>{unchanged ? "Original retained" : "Optimized"}: {formatByteSize(result.size)}</strong><small>{unchanged ? "No smaller structural representation found." : change === null ? "" : `${formatByteSize(file.size - result.size)} saved (${change < 0.1 ? "<0.1" : change.toFixed(1)}% smaller)`}</small></div>
      <a href={result.url} download={unchanged ? file.name : `optimized-${file.name}`} className="inline-flex items-center gap-2 text-sm"><Download size={16}/> {unchanged ? "Download original PDF" : "Download PDF"}</a>
    </div>}
  </div>;
}
