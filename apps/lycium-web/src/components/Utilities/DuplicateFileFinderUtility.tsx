"use client";

import React, { useState } from "react";

interface FileEntry {
  name: string;
  size: number;
  hash: string;
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function DuplicateFileFinderUtility() {
  const [groups, setGroups] = useState<FileEntry[][]>([]);
  const [scannedCount, setScannedCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setBusy(true);
    setScannedCount(files.length);

    const byHash = new Map<string, FileEntry[]>();
    for (const f of files) {
      const hash = await sha256Hex(f);
      const list = byHash.get(hash) ?? [];
      list.push({ name: f.name, size: f.size, hash });
      byHash.set(hash, list);
    }

    setGroups(Array.from(byHash.values()).filter((g) => g.length > 1));
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Select multiple files to check for exact SHA-256 duplicates</label>
        <input type="file" multiple onChange={handleFiles} className="text-sm" />
        {scannedCount > 0 && !busy && (
          <p className="mt-2 text-xs text-slate-500">
            Scanned {scannedCount} file(s) · Found {groups.length} duplicate group(s)
          </p>
        )}
      </div>

      {busy && <p className="text-sm text-slate-500">Hashing files locally...</p>}

      {groups.map((group) => (
        <div key={group[0].hash} className="rounded-xl border border-amber-300 bg-amber-50/40 p-4 text-sm dark:border-amber-900/60 dark:bg-amber-950/20">
          <div className="mb-2 text-xs font-mono text-slate-500">SHA-256: {group[0].hash.slice(0, 16)}… ({group[0].size} B)</div>
          <ul className="list-disc pl-5 space-y-1">
            {group.map((item, idx) => (
              <li key={idx}>{item.name}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
