"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useState } from "react";
import { Files, Upload } from "lucide-react";
import { formatByteSize } from "./fileChecksumModel";

type FileEntry = { name: string; size: number; hash: string };

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function DuplicateFileFinderUtility() {
  const [groups, setGroups] = useState<FileEntry[][]>([]);
  const [count, setCount] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  const scan = async (selection: FileList | null) => {
    const files = Array.from(selection ?? []);
    if (!files.length) return;
    setGroups([]); setCount(files.length); setError(""); setProgress(0);
    try {
      const sizeCounts = new Map<number, number>();
      files.forEach((file) => sizeCounts.set(file.size, (sizeCounts.get(file.size) ?? 0) + 1));
      if (files.some((file) => file.size > 256 * 1024 * 1024 && (sizeCounts.get(file.size) ?? 0) > 1)) {
        throw new Error("Matching-size files must be at most 256 MiB for in-browser hashing.");
      }
      const byHash = new Map<string, FileEntry[]>();
      for (let index = 0; index < files.length; index++) {
        const file = files[index]!;
        if ((sizeCounts.get(file.size) ?? 0) > 1) {
          const hash = await sha256Hex(file);
          const key = `${file.size}:${hash}`;
          byHash.set(key, [...(byHash.get(key) ?? []), { name: file.name, size: file.size, hash }]);
        }
        setProgress(index + 1);
      }
      setGroups(Array.from(byHash.values()).filter((group) => group.length > 1));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not hash the selected files.");
    } finally { setProgress(null); }
  };

  return <div className="grid gap-4">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy duplicate report" text={groups.map((group, index) => `Group ${index + 1} (SHA-256 ${group[0]?.hash}):\n${group.map(f => f.name).join("\n")}`).join("\n\n")}/></div>
    <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-4">
      <span className="flex items-center gap-2 font-medium"><Upload size={17}/> Select files to compare</span>
      <small>Exact matches are checked locally using SHA-256.</small>
      <input type="file" multiple disabled={progress !== null} onChange={(event) => { void scan(event.target.files); event.currentTarget.value = ""; }}/>
    </label>
    {progress !== null && <p role="status">Checking {progress} of {count} files…</p>}
    {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
    {count > 0 && progress === null && !error && <p role="status" className="text-sm">Scanned {count} files · {groups.length} duplicate groups</p>}
    <div className="grid gap-3">{groups.map((group) => <article key={group[0]!.hash} className="min-w-0 rounded-xl border p-3">
      <div className="mb-2 flex items-center gap-2 text-sm"><Files size={16}/><strong>{group.length} matching files</strong><span>{formatByteSize(group[0]!.size)}</span></div>
      <code className="block break-all text-xs opacity-70">{group[0]!.hash}</code>
      <ul className="mt-2 grid gap-1 text-sm">{group.map((file, index) => <li key={index} className="break-all">{file.name}</li>)}</ul>
    </article>)}</div>
  </div>;
}
