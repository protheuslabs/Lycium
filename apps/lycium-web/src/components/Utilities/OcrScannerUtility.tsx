"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, ScanText } from "lucide-react";
import type { Worker } from "tesseract.js";

function ocrAssetRoot() {
  const configured = process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium";
  const base = configured === "/" ? "" : configured.replace(/\/$/, "");
  return `${window.location.origin}${base}/ocr-runtime`;
}

export function OcrScannerUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const mounted = useRef(true);
  const scanId = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; scanId.current++; void workerRef.current?.terminate().catch(() => undefined); workerRef.current = null; };
  }, []);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const scan = async (next: File | undefined) => {
    if (!next || busy) return;
    if (!next.type.startsWith("image/") || !next.size || next.size > 20 * 1024 * 1024) {
      setStatus("Choose a nonempty image up to 20 MiB."); return;
    }
    const id = ++scanId.current;
    const active = () => mounted.current && scanId.current === id;
    setFile(next); setText(""); setConfidence(null); setStatus("Preparing local OCR"); setProgress(0); setBusy(true);
    let worker: Worker | undefined;
    try {
      const { createWorker } = await import("tesseract.js");
      const root = ocrAssetRoot();
      worker = await createWorker("eng", 1, {
        workerPath: `${root}/worker.min.js`, corePath: root, langPath: root, workerBlobURL: false,
        logger: message => {
          if (active()) { setStatus(message.status); setProgress(Math.round(message.progress * 100)); }
        },
      });
      if (!active()) return;
      workerRef.current = worker;
      const { data } = await worker.recognize(next);
      if (!active()) return;
      setText(data.text); setConfidence(data.confidence);
      setStatus(data.text.trim() ? "Scan complete. Review and edit the text below." : "No text detected.");
    } catch (cause) {
      if (active()) setStatus(cause instanceof Error ? cause.message : "Local OCR could not complete.");
    } finally {
      if (worker) await worker.terminate().catch(() => undefined);
      if (workerRef.current === worker) workerRef.current = null;
      if (active()) setBusy(false);
    }
  };

  const cancel = () => {
    scanId.current++;
    const worker = workerRef.current;
    workerRef.current = null;
    void worker?.terminate().catch(() => undefined);
    setBusy(false); setProgress(0); setStatus("Scan canceled. Select an image to retry.");
  };

  const clear = () => {
    setFile(null); setText(""); setConfidence(null); setProgress(0); setStatus("");
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Text copied."); }
    catch { setStatus("Clipboard access was denied."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a"); link.href = url; link.download = file ? `${file.name.replace(/\.[^.]+$/, "")}.txt` : "scan.txt"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="grid gap-4">
    <label className="flex cursor-pointer flex-col gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><ScanText size={18}/> Scan an image</span>
      <small>Local English OCR · up to 20 MiB</small>
      <input type="file" accept="image/*" disabled={busy} onChange={event => { const selected = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void scan(selected); }}/>
    </label>
    {status && <p role="status" className="text-sm">{status}{busy && ` · ${progress}%`}</p>}
    {busy && <><progress aria-label="OCR progress" value={progress} max={100}/><button type="button" onClick={cancel}>Cancel scan</button></>}
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      {file && preview && <div className="rounded-xl border p-3"><p className="mb-2 truncate text-sm">{file.name}</p><img src={preview} alt="Image to transcribe" className="max-h-96 w-full object-contain"/></div>}
      <div className="grid min-w-0 gap-2">
        {confidence !== null && <p>Recognition confidence · {Math.round(confidence)}%</p>}
        <label className="grid gap-2 text-sm font-medium">Extracted text
          <textarea rows={12} disabled={busy} value={text} onChange={event => setText(event.target.value)} placeholder="Text appears here after scanning." className="w-full rounded-xl border bg-transparent p-3 font-mono text-sm"/>
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!text} onClick={() => void copy()}><Copy size={15}/> Copy</button>
          <button type="button" disabled={busy || (!file && !text)} onClick={clear}>Clear scan</button>
          <button type="button" disabled={!text} onClick={download}><Download size={15}/> Download</button>
        </div>
      </div>
    </div>
  </div>;
}
