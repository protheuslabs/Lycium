"use client";

import { useRef, useState } from "react";
import { Files, Upload } from "lucide-react";
import { formatByteSize } from "./fileChecksumModel";

import { prioritizeDuplicateGroups, redundantGroupBytes, scanClassification, sizeCountsForFiles, type FileEntry, type SkippedFile } from "./duplicateFileFinderModel";

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function DuplicateFileFinderUtility() {
  const [groups, setGroups] = useState<FileEntry[][]>([]);
  const [skipped, setSkipped] = useState<SkippedFile[]>([]);
  const [count, setCount] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const [cancelled, setCancelled] = useState(false);

  const redundantCopies = groups.reduce((total, group) => total + group.length - 1, 0);
  const redundantBytes = groups.reduce((total, group) => total + redundantGroupBytes(group), 0);
  const exportReport = () => {
    const blob = new Blob([JSON.stringify({ filesSelected: count, filesScanned: count - skipped.length, complete: skipped.length === 0, skippedFiles: skipped, redundantCopies, redundantBytes, groups }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "duplicate-files.json"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const scan = async (selection: FileList | null) => {
    const files = Array.from(selection ?? []);
    if (!files.length) return;
    const run = ++generation.current;
    setCancelled(false); setGroups([]); setSkipped([]); setCount(files.length); setError(""); setProgress(0);
    try {
      const sizeCounts = sizeCountsForFiles(files);
      const skippedFiles: SkippedFile[] = [];
      const byHash = new Map<string, FileEntry[]>();
      for (let index = 0; index < files.length; index++) {
        if (run !== generation.current) return;
        const file = files[index]!;
        const classification = scanClassification(file.size, sizeCounts);
        const relativePath = file.webkitRelativePath || file.name;
        if (classification === "oversized") {
          skippedFiles.push({ relativePath, size: file.size, reason: "Matching-size file exceeds the 256 MiB browser hashing limit" });
        } else if (classification === "hash") {
          try {
            const hash = await sha256Hex(file);
            if (run !== generation.current) return;
            const key = `${file.size}:${hash}`;
            byHash.set(key, [...(byHash.get(key) ?? []), { name: file.name, relativePath, size: file.size, hash }]);
          } catch {
            if (run !== generation.current) return;
            skippedFiles.push({ relativePath, size: file.size, reason: "Could not read or hash file" });
          }
        }
        setProgress(index + 1);
      }
      if (run === generation.current) { setSkipped(skippedFiles); setGroups(prioritizeDuplicateGroups(byHash.values())); }
    } catch (cause) {
      if (run === generation.current) setError(cause instanceof Error ? cause.message : "Could not hash the selected files.");
    } finally { if (run === generation.current) setProgress(null); }
  };

  return <div className="grid gap-4">
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><Upload size={17}/> Select files to compare</span>
      <small>Exact matches are checked locally using SHA-256.</small>
      <input type="file" multiple disabled={progress !== null} onChange={(event) => { void scan(event.target.files); event.currentTarget.value = ""; }}/>
    </label>
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><Upload size={17}/> Scan a folder</span>
      <small>Includes subfolders and displays their relative paths. No files are removed.</small>
      <input type="file" multiple aria-label="Choose folder to scan" ref={(element) => { if (element) element.setAttribute("webkitdirectory", ""); }} disabled={progress !== null} onChange={(event) => { void scan(event.target.files); event.currentTarget.value = ""; }}/>
    </label>
    {progress !== null && <div className="flex items-center gap-3"><p role="status">Checking {progress} of {count} files…</p><button type="button" className="utility-chip" onClick={() => { ++generation.current; setProgress(null); setCount(0); setGroups([]); setSkipped([]); setCancelled(true); }}>Cancel scan</button></div>}
    {cancelled && <p role="status">Scan cancelled. No files were changed.</p>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
    {count > 0 && progress === null && !error && <div className="grid gap-2">
      <p role="status" className="text-sm">Scanned {count - skipped.length} files · {groups.length} duplicate groups · {redundantCopies} extra copies ({formatByteSize(redundantBytes)} if one copy per group is kept)</p>
      {skipped.length > 0 && <details className="rounded-lg border p-3"><summary className="cursor-pointer">Partial results: {skipped.length} files could not be checked. Expand to review.</summary><ul className="mt-2 grid gap-1 text-sm">{skipped.map((file, index) => <li key={index} className="break-all">{file.relativePath} — {file.reason}</li>)}</ul></details>}
      <button type="button" className="utility-chip w-fit" onClick={exportReport}>Download scan report (JSON)</button>
    </div>}
    <div className="grid gap-3">{groups.map((group) => <article key={group[0]!.hash} className="min-w-0 rounded-xl border p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><Files size={16}/><strong>{group.length} matching files</strong><span>{formatByteSize(group[0]!.size)} each</span><span>{formatByteSize(redundantGroupBytes(group))} reclaimable</span></div>
      <code className="block break-all text-xs opacity-70">{group[0]!.hash}</code>
      <ul className="mt-2 grid gap-1 text-sm">{group.map((file, index) => <li key={index} className="break-all">{file.relativePath}</li>)}</ul>
    </article>)}</div>
  </div>;
}
