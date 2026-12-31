"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, Download, Redo2, RotateCw, Scissors, Undo2, Upload } from "lucide-react";
import { zipSync } from "fflate";
import {
  inspectPdfBytes,
  mergePdfDocuments,
  resolveOrganizedPdfPageSelection,
  transformPdfPages,
  type PdfDocumentInspection,
  type PdfPageOperation,
} from "../../runtime/pdfMutation";
import "./studentUtilities.css";
import "./pdfOrganizer.css";

type LoadedPdf = {
  id: string;
  name: string;
  bytes: Uint8Array;
  info: PdfDocumentInspection;
};

type PageTile = {
  pageIndex: number;
  rotationDelta: 0 | 90 | 180 | 270;
  included: boolean;
  widthPt: number;
  heightPt: number;
  thumbUrl?: string;
};

function downloadBytes(bytes: Uint8Array, filename: string, mime = "application/pdf") {
  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PdfOrganizerUtility() {
  const [mode, setMode] = useState<"merge" | "organize">("merge");
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  const [organizeDoc, setOrganizeDoc] = useState<LoadedPdf | null>(null);
  const [pages, setPages] = useState<PageTile[]>([]);
  const [undoStack, setUndoStack] = useState<PageTile[][]>([]);
  const [redoStack, setRedoStack] = useState<PageTile[][]>([]);
  const [selectedPositions, setSelectedPositions] = useState<number[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [rangeText, setRangeText] = useState("");
  const [splitEveryN, setSplitEveryN] = useState("1");
  const [allowUnsigned, setAllowUnsigned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!organizeDoc) return;
    let alive = true;
    void (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const task = pdfjs.getDocument({ data: organizeDoc.bytes.slice() });
        const pdf = await task.promise;
        const limit = Math.min(pdf.numPages, 24);
        for (let p = 1; p <= limit && alive; p += 1) {
          const page = await pdf.getPage(p);
          const vp = page.getViewport({ scale: 0.25 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(vp.width));
          canvas.height = Math.max(1, Math.round(vp.height));
          await page.render({ canvas, viewport: vp }).promise;
          const url = canvas.toDataURL("image/png");
          if (alive) {
            setPages(curr => curr.map(tile => (tile.pageIndex === p - 1 ? { ...tile, thumbUrl: url } : tile)));
          }
        }
        void task.destroy();
      } catch {
        // Optional thumbnail preview; mutation remains unaffected if worker preview fails.
      }
    })();
    return () => { alive = false; };
  }, [organizeDoc]);

  const handleMergeUpload = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setBusy(true);
    setError("");
    try {
      const loaded: LoadedPdf[] = [];
      for (const file of Array.from(fileList)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const info = await inspectPdfBytes(bytes, file.name);
        loaded.push({ id: `${Date.now()}-${Math.random()}`, name: file.name, bytes, info });
      }
      setFiles(curr => [...curr, ...loaded]);
      setAllowUnsigned(false);
      setStatus(`Added ${loaded.length} PDF file(s) locally.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read PDF file.");
    } finally {
      setBusy(false);
    }
  };

  const handleOrganizeUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setStatus("");
    setOrganizeDoc(null); setPages([]); setUndoStack([]); setRedoStack([]);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfBytes(bytes, file.name);
      setUndoStack([]); setRedoStack([]); setSelectedPositions([]); setDragIndex(null); setAllowUnsigned(false);
      setOrganizeDoc({ id: `org-${Date.now()}`, name: file.name, bytes, info });
      setPages(info.pages.map(p => ({ pageIndex: p.pageIndex, rotationDelta: 0, included: true, widthPt: p.widthPt, heightPt: p.heightPt })));
      setRangeText(`1-${info.pageCount}`);
      setStatus(`Loaded ${file.name} (${info.pageCount} pages). Reorder, rotate, or split pages cleanly.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect PDF file.");
    } finally {
      setBusy(false);
    }
  };

  const runMerge = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await mergePdfDocuments(files.map(f => ({ name: f.name, bytes: f.bytes, allowUnsignedDerivative: allowUnsigned })));
      downloadBytes(res.bytes, "merged-derivative.pdf");
      setStatus(`Downloaded merged-derivative.pdf (${res.pageCount} pages).${res.warnings.length ? ` ${res.warnings[0]}` : ""}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF merge failed.");
    } finally {
      setBusy(false);
    }
  };

  const runSaveOrganized = async () => {
    if (!organizeDoc) return;
    setBusy(true);
    setError("");
    try {
      const ops: PdfPageOperation[] = pages.filter(p => p.included).map(p => ({ pageIndex: p.pageIndex, rotationDelta: p.rotationDelta }));
      const res = await transformPdfPages({ name: organizeDoc.name, bytes: organizeDoc.bytes, allowUnsignedDerivative: allowUnsigned }, ops);
      const base = organizeDoc.name.replace(/\.pdf$/i, "");
      downloadBytes(res.bytes, `${base}-organized.pdf`);
      setStatus(`Exported ${base}-organized.pdf (${res.pageCount} pages).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export organized PDF.");
    } finally {
      setBusy(false);
    }
  };

  const runSplitZip = async () => {
    if (!organizeDoc) return;
    setBusy(true);
    setError("");
    try {
      const step = Number(splitEveryN);
      if (!Number.isSafeInteger(step) || step < 1) throw new Error("Pages per split file must be a positive whole number.");
      const activeIndices = resolveOrganizedPdfPageSelection(pages, rangeText, organizeDoc.info.pageCount);
      const activePages = pages.filter(p => p.included && activeIndices.includes(p.pageIndex));
      const parts: Array<{ label: string; bytes: Uint8Array }> = [];
      for (let i = 0; i < activePages.length; i += step) {
        const operations = activePages.slice(i, i + step).map(({ pageIndex, rotationDelta }) => ({ pageIndex, rotationDelta }));
        const result = await transformPdfPages({ name: organizeDoc.name, bytes: organizeDoc.bytes, allowUnsignedDerivative: allowUnsigned }, operations);
        parts.push({ label: `part-${parts.length + 1}.pdf`, bytes: result.bytes });
      }
      if (parts.length === 1) {
        downloadBytes(parts[0]!.bytes, parts[0]!.label);
      } else {
        const entries = Object.fromEntries(parts.map(p => [p.label, p.bytes]));
        downloadBytes(zipSync(entries), `${organizeDoc.name.replace(/\.pdf$/i, "")}-split.zip`, "application/zip");
      }
      setStatus(`Split into ${parts.length} derivative PDF file(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Split failed.");
    } finally {
      setBusy(false);
    }
  };

  const commitPages = (updater: (curr: PageTile[]) => PageTile[]) => {
    setPages((curr) => {
      const next = updater(curr);
      setUndoStack((u) => [...u.slice(-19), curr]);
      setRedoStack([]);
      return next;
    });
  };

  const undoPages = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, pages]);
    setPages(prev);
    setSelectedPositions([]);
  };

  const redoPages = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1]!;
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, pages]);
    setPages(next);
    setSelectedPositions([]);
  };

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return;
    commitPages((curr) => {
      const next = [...curr];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      return next;
    });
    setSelectedPositions([]);
  };

  const anySigned = mode === "merge" ? files.some(f => f.info.hasDigitalSignatures) : Boolean(organizeDoc?.info.hasDigitalSignatures);

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row" role="group" aria-label="PDF organizer mode">
        <button type="button" className="utility-chip" aria-pressed={mode === "merge"} onClick={() => setMode("merge")}>Merge PDFs</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "organize"} onClick={() => setMode("organize")}>Organize &amp; Split PDF</button>
      </div>

      {anySigned && (
        <label className="utility-verdict is-fail" style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
          <input type="checkbox" checked={allowUnsigned} onChange={e => setAllowUnsigned(e.target.checked)} />
          <span>A loaded PDF contains digital signature metadata. Confirm creating an <strong>unsigned derivative</strong> copy (signatures are never preserved when mutating PDFs).</span>
        </label>
      )}

      {mode === "merge" ? (
        <>
          <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <Upload size={15} /> Add PDF file(s)
            <input type="file" accept="application/pdf,.pdf" multiple hidden disabled={busy} onChange={e => { void handleMergeUpload(e.target.files); e.currentTarget.value = ""; }} />
          </label>
          {files.length > 0 && (
            <div className="utility-list-card">
              {files.map((item, idx) => (
                <div key={item.id} className="utility-list-row">
                  <span><strong>{idx + 1}. {item.name}</strong> · {item.info.pageCount} pages{item.info.hasDigitalSignatures ? " · signed" : ""}</span>
                  <div className="utility-row-actions">
                    <button type="button" className="utility-chip" disabled={idx === 0} onClick={() => setFiles(curr => { const next = [...curr]; [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!]; return next; })} aria-label={`Move ${item.name} up`}><ArrowUp size={13} /></button>
                    <button type="button" className="utility-chip" disabled={idx === files.length - 1} onClick={() => setFiles(curr => { const next = [...curr]; [next[idx], next[idx + 1]] = [next[idx + 1]!, next[idx]!]; return next; })} aria-label={`Move ${item.name} down`}><ArrowDown size={13} /></button>
                    <button type="button" className="utility-chip" onClick={() => setFiles(curr => curr.filter(f => f.id !== item.id))}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="utility-primary-button" disabled={!files.length || busy} onClick={() => void runMerge()}>
            <Download size={15} /> Merge {files.length} PDF(s)
          </button>
        </>
      ) : (
        <>
          <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <Upload size={15} /> Load PDF to organize or split
            <input type="file" accept="application/pdf,.pdf" hidden disabled={busy} onChange={e => { void handleOrganizeUpload(e.target.files?.[0]); e.currentTarget.value = ""; }} />
          </label>
          {organizeDoc && (
            <>
              <div className="utility-subgrid">
                <label className="utility-chem-field"><span>Page range filter (e.g. 1-3, 5)</span><input value={rangeText} onChange={e => setRangeText(e.target.value)} /></label>
                <label className="utility-chem-field"><span>Pages per split file</span><input inputMode="numeric" value={splitEveryN} onChange={e => setSplitEveryN(e.target.value)} /></label>
              </div>
              <small className="pdf-organizer-range-help">Split uses kept pages in their current order; this range narrows that list.</small>
              <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
                <span className="utility-note"><strong>{pages.filter(p => p.included).length}</strong> of {pages.length} pages included</span>
                <button type="button" className="utility-chip" disabled={!undoStack.length} onClick={undoPages}><Undo2 size={13} /> Undo</button>
                <button type="button" className="utility-chip" disabled={!redoStack.length} onClick={redoPages}><Redo2 size={13} /> Redo</button>
                {selectedPositions.length > 0 && (
                  <>
                    <button type="button" className="utility-chip" onClick={() => commitPages(curr => curr.map((t, i) => (selectedPositions.includes(i) ? { ...t, rotationDelta: ((t.rotationDelta + 90) % 360) as 0 | 90 | 180 | 270 } : t)))}>Rotate selected ({selectedPositions.length})</button>
                    <button type="button" className="utility-chip" onClick={() => commitPages(curr => curr.map((t, i) => (selectedPositions.includes(i) ? { ...t, included: !t.included } : t)))}>Toggle Keep/Skip</button>
                    <button type="button" className="utility-chip" onClick={() => setSelectedPositions([])}>Clear</button>
                  </>
                )}
              </div>
              <div className="utility-swatch-grid pdf-organizer-page-grid">
                {pages.map((tile, idx) => (
                  <div
                    key={`${tile.pageIndex}-${idx}`}
                    className={`utility-swatch-card pdf-organizer-page-card${tile.included ? "" : " is-skipped"}${selectedPositions.includes(idx) ? " is-selected" : ""}`}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) movePage(dragIndex, idx);
                      setDragIndex(null);
                    }}
                  >
                    <div className="pdf-organizer-page-preview" style={{ aspectRatio: `${tile.widthPt} / ${tile.heightPt}` }}>
                      {tile.thumbUrl ? <img src={tile.thumbUrl} alt={`Preview of page ${tile.pageIndex + 1}`} style={{ transform: `rotate(${tile.rotationDelta}deg)` }} /> : <span>Page {tile.pageIndex + 1}</span>}
                    </div>
                    <div className="pdf-organizer-page-heading">
                      <label>
                      <input type="checkbox" checked={selectedPositions.includes(idx)} onChange={() => setSelectedPositions(curr => curr.includes(idx) ? curr.filter(p => p !== idx) : [...curr, idx])} />
                      <strong>Page {tile.pageIndex + 1}</strong>
                      </label>
                      <span>{tile.included ? "Included" : "Skipped"} · {tile.rotationDelta}°</span>
                    </div>
                    <div className="utility-row-actions pdf-organizer-page-actions">
                      <button type="button" className="utility-chip" disabled={idx === 0} aria-label={`Move page ${tile.pageIndex + 1} left`} onClick={() => movePage(idx, idx - 1)}><ArrowLeft size={12} /></button>
                      <button type="button" className="utility-chip" disabled={idx === pages.length - 1} aria-label={`Move page ${tile.pageIndex + 1} right`} onClick={() => movePage(idx, idx + 1)}><ArrowRight size={12} /></button>
                      <button type="button" className="utility-chip" onClick={() => commitPages(curr => curr.map((t, i) => (i === idx ? { ...t, included: !t.included } : t)))}>{tile.included ? "Skip" : "Include"}</button>
                      <button type="button" className="utility-chip" aria-label={`Duplicate page ${tile.pageIndex + 1}`} onClick={() => { commitPages(curr => [...curr.slice(0, idx + 1), { ...tile }, ...curr.slice(idx + 1)]); setSelectedPositions(curr => curr.map(position => position > idx ? position + 1 : position)); }}><Copy size={12} /></button>
                      <button type="button" className="utility-chip" aria-label={`Rotate page ${tile.pageIndex + 1}`} onClick={() => commitPages(curr => curr.map((t, i) => (i === idx ? { ...t, rotationDelta: ((t.rotationDelta + 90) % 360) as 0 | 90 | 180 | 270 } : t)))}><RotateCw size={12} /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="utility-row-actions">
                <button type="button" className="utility-primary-button" style={{ flex: 1 }} disabled={busy || !pages.some(p => p.included)} onClick={() => void runSaveOrganized()}><Download size={15} /> Save organized PDF</button>
                <button type="button" className="utility-chem-action" disabled={busy || !pages.some(p => p.included)} onClick={() => void runSplitZip()}><Scissors size={15} /> Split PDF</button>
              </div>
            </>
          )}
        </>
      )}

      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      <small>Runs 100% locally in your browser (`pdf-lib` mutation, `PDF.js` preview). Encrypted PDFs are rejected rather than stripped, and outputs are clean derivative files.</small>
    </div>
  );
}
