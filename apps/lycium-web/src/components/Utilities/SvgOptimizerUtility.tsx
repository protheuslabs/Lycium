"use client";

import "./utilityRefinement.css";

import { useEffect, useState } from "react";
import { Copy, Download, FileUp } from "lucide-react";

const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <!-- Sample icon -->
  <circle cx="12" cy="12" r="10" fill="#2563eb" />
</svg>`;

export function SvgOptimizerUtility() {
  const [input, setInput] = useState(SAMPLE);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [removeDimensions, setRemoveDimensions] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const doc = new DOMParser().parseFromString(input, "image/svg+xml");
      if (doc.querySelector("parsererror") || doc.documentElement.localName !== "svg" ||
        doc.documentElement.namespaceURI !== "http://www.w3.org/2000/svg") throw new Error("Enter a valid SVG with the SVG namespace.");
      if (removeDimensions && doc.documentElement.hasAttribute("viewBox")) {
        doc.documentElement.removeAttribute("width"); doc.documentElement.removeAttribute("height");
      }
      const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
      const comments: Node[] = [];
      while (walker.nextNode()) comments.push(walker.currentNode);
      comments.filter(node => !/license|copyright|@preserve/i.test(node.textContent ?? "")).forEach(node => node.parentNode?.removeChild(node));
      setOutput(new XMLSerializer().serializeToString(doc.documentElement));
      setError("");
    } catch (cause) {
      setOutput(""); setError(cause instanceof Error ? cause.message : "Invalid SVG.");
    }
  }, [input, removeDimensions]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([output], { type: "image/svg+xml" }));
    const link = document.createElement("a"); link.href = url; link.download = "optimized.svg"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(output); setCopied(true); window.setTimeout(() => setCopied(false), 1200); }
    catch { setError("Clipboard access is unavailable."); }
  };
  const downloadFavicon = async () => {
    const source = URL.createObjectURL(new Blob([output], { type: "image/svg+xml" }));
    try {
      const image = new Image(); image.src = source; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = 64; canvas.height = 64;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      context.drawImage(image, 0, 0, 64, 64);
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG export failed.")), "image/png"));
      const url = URL.createObjectURL(png);
      const link = document.createElement("a"); link.href = url; link.download = "favicon-64.png"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "PNG export failed."); }
    finally { URL.revokeObjectURL(source); }
  };
  const originalSize = new Blob([input]).size, outputSize = new Blob([output]).size;
  return <div className="grid gap-3 utility-refined">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
      <span>{originalSize} B → {outputSize} B</span>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1"><FileUp size={15}/> Import
          <input hidden type="file" accept=".svg,image/svg+xml" onChange={event => {
            const file = event.target.files?.[0]; event.currentTarget.value = "";
            if (!file) return;
            if (file.size > 1024 * 1024) { setError("Choose an SVG under 1 MiB."); return; }
            void file.text().then(setInput).catch(() => setError("Could not read the SVG."));
          }}/>
        </label>
        <button type="button" disabled={!output} onClick={() => void copy()} className="inline-flex items-center gap-1"><Copy size={15}/> {copied ? "Copied" : "Copy"}</button>
        <button type="button" className="utility-chip" disabled={!output || input === output} onClick={() => setInput(output)}>Use optimized as input</button>
        <button type="button" disabled={!output} onClick={download} className="inline-flex items-center gap-1"><Download size={15}/> Download</button>
        <button type="button" disabled={!output} onClick={() => void downloadFavicon()} className="inline-flex items-center gap-1"><Download size={15}/> 64px PNG</button>
      </div>
    </div>
    <label className="utility-chip"><input type="checkbox" checked={removeDimensions} onChange={event => setRemoveDimensions(event.target.checked)}/> Remove width and height when viewBox exists</label>
    {error && <p role="alert">{error}</p>}
    <div className="grid gap-3 md:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm">Original SVG<textarea rows={12} value={input} onChange={event => setInput(event.target.value)} className="w-full rounded-lg border bg-transparent p-3 font-mono text-xs"/></label>
      <label className="grid min-w-0 gap-1 text-sm">Optimized SVG<textarea rows={12} readOnly value={output} className="w-full rounded-lg border bg-transparent p-3 font-mono text-xs"/></label>
    </div>
    <small>Removes comments and the XML declaration while preserving text, metadata, and license comments.</small>
  </div>;
}
