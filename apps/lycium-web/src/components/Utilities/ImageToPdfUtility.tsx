"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, FileDown, X } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { imagePdfLayout, type PdfPageFormat, type PdfOrientation } from "./imageToPdfModel";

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
  const [format, setFormat] = useState<PdfPageFormat>("fit");
  const [orientation, setOrientation] = useState<PdfOrientation>("portrait");
  const [margin, setMargin] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files);
    const supported = incoming.filter(file => ["image/png", "image/jpeg"].includes(file.type));
    const rejected = incoming.length - supported.length;
    setError(rejected ? `Skipped ${rejected} unsupported file(s). Choose PNG or JPEG images.` : "");
    if (!supported.length) return;
    setDownloadUrl(null);
    const entries = supported.map((file) => ({ id: crypto.randomUUID(), file }));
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
        const layout = imagePdfLayout(image.width, image.height, format, orientation, margin);
        const page = doc.addPage([layout.pageWidth, layout.pageHeight]);
        page.drawImage(image, { x: layout.x, y: layout.y, width: layout.width, height: layout.height });
      }
      const bytes = await doc.save();
      setDownloadUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create PDF."); }
    finally { setBusy(false); }
  };

  return <div className="grid gap-4">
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
    {images.length > 0 && <div className="flex items-center justify-between"><span>{images.length} page(s)</span><button type="button" disabled={busy} onClick={() => { setImages([]); setDownloadUrl(null); setError(""); }}>Clear pages</button></div>}
    {images.length > 0 && <fieldset className="grid gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">PDF page layout</legend>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Page size</span><select disabled={busy} value={format} onChange={(event) => { setFormat(event.target.value as PdfPageFormat); setDownloadUrl(null); }}><option value="fit">Fit to image</option><option value="a4">A4</option><option value="letter">US Letter</option></select></label>
        <label className="utility-chem-field"><span>Page orientation</span><select disabled={busy || format === "fit"} value={orientation} onChange={(event) => { setOrientation(event.target.value as PdfOrientation); setDownloadUrl(null); }}><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="auto">Match each image</option></select></label>
        <label className="utility-chem-field"><span>Page margin</span><select disabled={busy} value={margin} onChange={(event) => { setMargin(Number(event.target.value)); setDownloadUrl(null); }}><option value={0}>None</option><option value={18}>0.25 inch</option><option value={36}>0.5 inch</option><option value={72}>1 inch</option></select></label>
      </div>
      <small>Images keep their proportions and are centered on the page. Fit to image keeps the original image dimensions and adds the chosen margin.</small>
    </fieldset>}
    {images.length > 0 && <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} onClick={() => void buildPdf()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Creating PDF…" : "Create PDF"}</button>
      {downloadUrl && <a href={downloadUrl} download="images-combined.pdf" className="inline-flex items-center gap-1 text-sm"><FileDown size={16}/> Download PDF</a>}
    </div>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
  </div>;
}
