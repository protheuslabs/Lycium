"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import "./studentUtilities.css";

async function digestHex(algo: "SHA-256" | "SHA-512" | "SHA-1", buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function FileChecksumUtility() {
  const [fileName, setFileName] = useState("");
  const [hashes, setHashes] = useState<{ sha256: string; sha512: string; sha1: string } | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(`${file.name} (${file.size.toLocaleString()} bytes)`);
    const buf = await file.arrayBuffer();
    const [sha256, sha512, sha1] = await Promise.all([
      digestHex("SHA-256", buf),
      digestHex("SHA-512", buf),
      digestHex("SHA-1", buf),
    ]);
    setHashes({ sha256, sha512, sha1 });
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select file to hash
        <input type="file" hidden onChange={(e) => void handleFile(e.target.files?.[0])} />
      </label>

      {fileName && <small>{fileName}</small>}

      {hashes && (
        <div className="utility-list-card" style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.78rem", wordBreak: "break-all" }}>
          <div><strong>SHA-256:</strong> {hashes.sha256}</div>
          <div><strong>SHA-512:</strong> {hashes.sha512}</div>
          <div><strong>SHA-1:</strong> {hashes.sha1}</div>
        </div>
      )}
      <small>Computed 100% locally using Web Crypto SubtleCrypto. Files are never uploaded.</small>
    </div>
  );
}
