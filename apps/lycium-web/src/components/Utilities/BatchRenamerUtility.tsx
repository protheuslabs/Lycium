"use client";

import { useState } from "react";
import { Download, Upload, Archive, X } from "lucide-react";
import { zipSync } from "fflate";
import { buildRenamePlan } from "./batchRenamerModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

export function BatchRenamerUtility() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("study-");
  const [enumerate, setEnumerate] = useState(true);
  const [padding, setPadding] = useState("1");
  const [start, setStart] = useState("1");
  const [find, setFind] = useState(" ");
  const [replaceWith, setReplaceWith] = useState("-");
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [allOccurrences, setAllOccurrences] = useState(true);
  const [casing, setCasing] = useState<"original" | "lower" | "upper">("original");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  let renamed: ReturnType<typeof buildRenamePlan> = [];
  let planError = "";
  try { renamed = buildRenamePlan(files.map(file => file.name), prefix, find, replaceWith, casing, start.trim() ? Number(start) : NaN, enumerate ? Number(padding) : 1, enumerate, { caseSensitive, allOccurrences }); } catch (cause) { planError = cause instanceof Error ? cause.message : "Check rename rules."; }
  const exceedsZipLimit = files.reduce((sum, file) => sum + file.size, 0) > 64 * 1024 * 1024;
  const visibleError = error || planError || (exceedsZipLimit ? "Keep the combined file size under 64 MiB for browser ZIP export; individual files can still be saved." : "");

  const downloadZip = async () => {
    setError(""); setBusy(true);
    try {
      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      if (totalBytes > 64 * 1024 * 1024) throw new Error("Keep the combined file size under 64 MiB for browser ZIP export.");
      if (planError) throw new Error(planError);
      const entries: Record<string, Uint8Array> = Object.create(null);
      for (let index = 0; index < files.length; index += 1) entries[renamed[index]!.nextName] = new Uint8Array(await files[index]!.arrayBuffer());
      const blob = new Blob([zipSync(entries)], { type: "application/zip" });
      const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "renamed-files.zip"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create the archive."); }
    finally { setBusy(false); }
  };

  return (
    <div className="utility-chemistry batch-renamer-workspace">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select files
        <input type="file" multiple hidden aria-label="Select files to rename" onChange={(e) => {
          const incoming = Array.from(e.target.files ?? []);
          if (files.length + incoming.length > 500) {
            setError("Rename up to 500 files at once."); e.currentTarget.value = ""; return;
          }
          setFiles(previous => [...previous, ...incoming]);
          setError(""); e.currentTarget.value = "";
        }} />
      </label>

      <div className="utility-subgrid">
        <label className="utility-row-actions"><input type="checkbox" checked={enumerate} onChange={e => setEnumerate(e.target.checked)} />Add sequence numbers</label>
        {enumerate && <><label className="utility-chem-field"><span>Start number</span><input type="number" min={0} step={1} value={start} onChange={e => setStart(e.target.value)}/></label>
        <label className="utility-chem-field"><span>Sequence digits</span><input type="number" min={1} max={12} step={1} value={padding} onChange={e => setPadding(e.target.value)}/></label></>}
        <label className="utility-chem-field"><span>Prefix</span><input value={prefix} onChange={(e) => { setPrefix(e.target.value); setError(""); }} /></label>
        <label className="utility-chem-field"><span>Find</span><input value={find} onChange={(e) => { setFind(e.target.value); setError(""); }} /></label>
        <label className="utility-chem-field"><span>Replace with</span><input value={replaceWith} onChange={(e) => { setReplaceWith(e.target.value); setError(""); }} /></label>
        <label className="utility-row-actions"><input type="checkbox" checked={caseSensitive} onChange={e => { setCaseSensitive(e.target.checked); setError(""); }} />Match case</label>
        <label className="utility-row-actions"><input type="checkbox" checked={allOccurrences} onChange={e => { setAllOccurrences(e.target.checked); setError(""); }} />Replace all occurrences</label>
        <label className="utility-chem-field"><span>Filename case</span><select value={casing} onChange={e => setCasing(e.target.value as typeof casing)}><option value="original">Preserve</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option></select></label>
      </div>

      {files.length > 0 && <div className="batch-renamer-summary" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}><strong>{files.length} files selected</strong><button type="button" className="utility-chip" disabled={busy} onClick={() => { setFiles([]); setError(""); }}>Clear</button><button type="button" className="utility-primary-button" disabled={busy || !!planError || exceedsZipLimit} onClick={() => void downloadZip()}><Archive size={14}/>{busy ? "Creating ZIP…" : "Download renamed ZIP"}</button></div>}
      {visibleError && <p role="alert">{visibleError}</p>}
      {renamed.length > 0 && !planError && (
        <div className="utility-list-card">
          {renamed.map((r, i) => (
            <div key={i} className="utility-list-row" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span style={{ flex: "1 1 180px", minWidth: 0, overflowWrap: "anywhere", fontSize: "0.8rem" }}><span className="batch-old-name">{r.originalName}</span> → <strong>{r.nextName}</strong></span>
              <button
                type="button"
                className="utility-chip"
                onClick={() => {
                  const url = URL.createObjectURL(files[i]!);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = r.nextName;
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              >
                <Download size={12} /> Save
              </button>
              <button type="button" className="utility-chip" disabled={busy} aria-label={`Remove ${r.originalName}`} onClick={() => { setFiles(previous => previous.filter((_, index) => index !== i)); setError(""); }}><X size={12}/></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
