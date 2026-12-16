"use client";

import { useEffect, useState } from "react";
import { Copy, Download, ScanText } from "lucide-react";

interface TextDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

export function OcrScannerUtility() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const scan = async (next: File | undefined) => {
    if (!next) return;
    if (!next.type.startsWith("image/") || next.size > 20 * 1024 * 1024) {
      setStatus("Choose an image smaller than 20 MiB."); return;
    }
    setFile(next); setText(""); setStatus("");
    const Detector = (window as unknown as { TextDetector?: new () => TextDetectorLike }).TextDetector;
    if (!Detector) {
      setStatus("This browser does not support the TextDetector API. You can transcribe the image manually."); return;
    }
    setBusy(true);
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(next);
      const blocks = await new Detector().detect(bitmap);
      setText(blocks.map((block) => block.rawValue).join("\n"));
      if (!blocks.length) setStatus("No text blocks detected.");
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "Text detection failed."); }
    finally { bitmap?.close(); setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Text copied."); }
    catch { setStatus("Clipboard access was denied."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url; link.download = "scan.txt"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="grid gap-4">
    <label className="flex cursor-pointer flex-col gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><ScanText size={18}/> Scan an image</span>
      <small>Local browser detection · up to 20 MiB</small>
      <input type="file" accept="image/*" disabled={busy} onChange={(event) => { void scan(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    </label>
    {status && <p role="status" className="text-sm">{status}</p>}
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      {file && preview && <div className="rounded-xl border p-3"><p className="mb-2 truncate text-sm">{file.name}</p><img src={preview} alt="Image to transcribe" className="max-h-96 w-full object-contain"/></div>}
      <div className="grid min-w-0 gap-2">
        <label className="grid gap-2 text-sm font-medium">Extracted text
          <textarea rows={12} value={text} onChange={(event) => setText(event.target.value)} placeholder={busy ? "Scanning…" : "Text appears here, or enter a transcription."} className="w-full rounded-xl border bg-transparent p-3 font-mono text-sm"/>
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!text} onClick={() => void copy()} className="inline-flex items-center gap-1 text-sm disabled:opacity-50"><Copy size={15}/> Copy</button>
          <button type="button" disabled={!text} onClick={download} className="inline-flex items-center gap-1 text-sm disabled:opacity-50"><Download size={15}/> Download</button>
        </div>
      </div>
    </div>
  </div>;
}
