"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, FileDown, X } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { formatByteSize } from "./fileChecksumModel";

export function PdfCompressorUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const optimize = async () => {
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error("Choose a PDF no larger than 100 MiB.");
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      const bytes = await pdf.save({ useObjectStreams: true });
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not optimize this PDF."); }
    finally { setBusy(false); }
  };

  const change = file && result ? Math.round((1 - result.size / file.size) * 100) : null;
  const clear = () => { setFile(null); setResult(null); setError(""); };
  return <div className="pdf-compressor-workspace">
    <label className="pdf-compressor-dropzone">
      <span className="flex items-center gap-2 font-medium"><FileDown size={18}/> Select a PDF</span>
      <small>Local structural optimization · up to 100 MiB</small>
      <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => {
        const next = event.target.files?.[0];
        if (next) { setFile(next); setResult(null); setError(""); }
        event.currentTarget.value = "";
      }}/>
    </label>
    <p className="text-sm opacity-75">Rewrites PDF object streams. Embedded images are not recompressed, and some files may grow.</p>
    {file && <div className="pdf-compressor-file">
      <div><strong className="break-all">{file.name}</strong><span>Original · {formatByteSize(file.size)}</span></div>
      <button type="button" disabled={busy} className="utility-chip" onClick={clear}><X size={14}/> Remove file</button>
      <button type="button" disabled={busy} onClick={() => void optimize()} className="justify-self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Optimizing…" : "Optimize PDF"}</button>
    </div>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
    {file && result && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
      <div className="grid gap-1"><strong>Optimized · {formatByteSize(result.size)}</strong><small>{change === null ? "" : change > 0 ? `${change}% smaller` : change < 0 ? `${-change}% larger` : "Same file size"}</small><span className="text-sm">Change · {formatByteSize(Math.abs(file.size - result.size))}</span></div>
      <div className="flex flex-wrap gap-3"><a href={result.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm"><ExternalLink size={16}/> Preview</a><a href={result.url} download={`optimized-${file.name}`} className="inline-flex items-center gap-2 text-sm"><Download size={16}/> Download PDF</a></div>
    </div>}
  </div>;
}
