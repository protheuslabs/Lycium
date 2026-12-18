"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, FileDown, X } from "lucide-react";
import { PDFDocument } from "pdf-lib";

type ImageEntry = { id: string; file: File };

function ImagePreview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return url ? <img src={url} alt="" className="h-32 w-full bg-slate-100 object-contain dark:bg-slate-800"/> : null;
}

export function ImageToPdfUtility() {
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files);
    if (incoming.some((file) => !["image/png", "image/jpeg"].includes(file.type))) {
      setError("Choose PNG or JPEG images."); return;
    }
    setError(""); setDownloadUrl(null);
    const entries = incoming.map((file) => ({ id: crypto.randomUUID(), file }));
    setImages((previous) => [...previous, ...entries]);
  };

  const updateOrder = (index: number, target: number) => {
    setDownloadUrl(null);
    setImages((previous) => {
      const next = [...previous];
      if (target < 0) next.splice(index, 1);
      else [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const buildPdf = async () => {
    setBusy(true); setError(""); setDownloadUrl(null);
    try {
      const doc = await PDFDocument.create();
      for (const { file } of images) {
        const bytes = await file.arrayBuffer();
        const image = file.type === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const page = doc.addPage([image.width, image.height]);
        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
      }
      const bytes = await doc.save();
      setDownloadUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create PDF."); }
    finally { setBusy(false); }
  };

  return <div className="grid gap-4">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy page order" text={images.map((image, index) => `${index + 1}. ${image.file.name}`).join("\n")}/></div>
    <label className="relative flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed p-4">
      <strong>Add PNG or JPEG images</strong><small>Pages appear in the order shown below.</small>
      <input type="file" accept="image/png,image/jpeg" multiple disabled={busy} className="mt-2 text-sm" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }}/>
    </label>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-3">
      {images.map((image, index) => <article key={image.id} className="overflow-hidden rounded-lg border">
        <ImagePreview file={image.file}/>
        <div className="grid gap-2 p-2"><span className="truncate text-sm" title={image.file.name}>{index + 1}. {image.file.name}</span>
          <div className="flex gap-2">
            <button type="button" aria-label="Move page up" disabled={busy || index === 0} onClick={() => updateOrder(index, index - 1)}><ArrowUp size={16}/></button>
            <button type="button" aria-label="Move page down" disabled={busy || index === images.length - 1} onClick={() => updateOrder(index, index + 1)}><ArrowDown size={16}/></button>
            <button type="button" aria-label="Remove image" disabled={busy} onClick={() => updateOrder(index, -1)}><X size={16}/></button>
          </div>
        </div>
      </article>)}
    </div>
    {images.length > 0 && <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} onClick={() => void buildPdf()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Creating PDF…" : "Create PDF"}</button>
      {downloadUrl && <a href={downloadUrl} download="images-combined.pdf" className="inline-flex items-center gap-1 text-sm"><FileDown size={16}/> Download PDF</a>}
    </div>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
  </div>;
}
