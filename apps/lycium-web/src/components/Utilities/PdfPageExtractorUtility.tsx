"use client";

import { useEffect, useState } from "react";
import { Download, FileStack } from "lucide-react";
import { inspectPdfBytes, parsePageRanges, splitPdfDocument } from "../../runtime/pdfMutation";

export function PdfPageExtractorUtility() {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [range, setRange] = useState("1");
  const [result, setResult] = useState<{ url: string; count: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const load = async (next: File | undefined) => {
    if (!next) return;
    setFile(null); setResult(null); setError(""); setBusy(true);
    try {
      const bytes = new Uint8Array(await next.arrayBuffer());
      const info = await inspectPdfBytes(bytes, next.name);
      setFile({ name: next.name, bytes, pages: info.pageCount }); setRange("1");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not read PDF."); }
    finally { setBusy(false); }
  };

  let indices: number[] = [];
  let rangeError = "";
  if (file) {
    try { indices = parsePageRanges(range, file.pages); }
    catch (cause) { rangeError = cause instanceof Error ? cause.message : "Invalid page range."; }
  }

  const extract = async () => {
    if (!file || rangeError || !indices.length) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const [out] = await splitPdfDocument(
        { name: file.name, bytes: file.bytes, allowUnsignedDerivative: true },
        [{ label: "extracted.pdf", pageIndices: indices }],
      );
      if (!out) throw new Error("No PDF was produced.");
      const blob = new Blob([new Uint8Array(out.bytes)], { type: "application/pdf" });
      setResult({ url: URL.createObjectURL(blob), count: indices.length });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Extraction failed."); }
    finally { setBusy(false); }
  };

  return <div className="grid gap-4">
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><FileStack size={18}/> Select PDF</span>
      <small>Extract selected pages locally.</small>
      <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => { void load(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    </label>
    {file && <div className="grid gap-3 rounded-xl border p-4">
      <div className="grid gap-1"><strong className="break-all">{file.name}</strong><small>{file.pages} pages</small></div>
      <label className="grid gap-1 text-sm">Pages to extract
        <input className="rounded-lg border bg-transparent p-2" value={range} disabled={busy} placeholder="1-3, 5" onChange={(event) => { setRange(event.target.value); setResult(null); }}/>
      </label>
      <small>{rangeError || `${indices.length} selected · use ranges such as 1-3, 5`}</small>
      <button type="button" disabled={busy || !!rangeError || !indices.length} onClick={() => void extract()} className="justify-self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Working…" : "Extract pages"}</button>
      {result && <a href={result.url} download={`${file.name.replace(/\.pdf$/i, "")}-extracted.pdf`} className="inline-flex items-center gap-2 text-sm"><Download size={16}/> Download {result.count} pages</a>}
    </div>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
  </div>;
}
