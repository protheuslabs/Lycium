"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Upload } from "lucide-react";
import { compareSha256, formatByteSize, MAX_CHECKSUM_FILE_BYTES } from "./fileChecksumModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

async function digestHex(algo: "SHA-256" | "SHA-512" | "SHA-1", buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function FileChecksumUtility() {
  const [fileName, setFileName] = useState("");
  const [hashes, setHashes] = useState<{ sha256: string; sha512: string; sha1: string } | null>(null);
  const [expected, setExpected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const comparison = useMemo(() => hashes ? compareSha256(expected, hashes.sha256) : "invalid", [expected, hashes]);
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setHashes(null); setExpected(""); setFileName(`${file.name} (${formatByteSize(file.size)})`);
    if (file.size > MAX_CHECKSUM_FILE_BYTES) { setError("Choose a file no larger than 64 MiB so it can be hashed safely in browser memory."); return; }
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const [sha256, sha512, sha1] = await Promise.all([digestHex("SHA-256", buf), digestHex("SHA-512", buf), digestHex("SHA-1", buf)]);
      setHashes({ sha256, sha512, sha1 });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The file could not be hashed in this browser."); }
    finally { setBusy(false); }
  };

  const copyDigest = async (algorithm: string, digest: string) => { try { await navigator.clipboard.writeText(digest); setCopied(algorithm); window.setTimeout(() => setCopied(""), 1200); } catch { setError("Clipboard access is unavailable; select and copy the digest manually."); } };

  return (
    <div className="utility-chemistry checksum-workspace">
      <label className="utility-chem-action checksum-file-select" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: busy ? "wait" : "pointer" }}>
        <Upload size={15} /> Select file to hash
        <input type="file" hidden disabled={busy} aria-label="Select file to hash" onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>

      {fileName && <div className="checksum-file-summary"><strong>{fileName}</strong>{busy && <span role="status">Hashing locally…</span>}</div>}
      {error && <p role="alert">{error}</p>}

      {hashes && (
        <div className="utility-list-card checksum-digests">
          {(["SHA-256", "SHA-512", "SHA-1"] as const).map((algorithm) => { const key = algorithm.toLowerCase().replace("-", "") as "sha256" | "sha512" | "sha1"; return <div key={algorithm}><strong>{algorithm}</strong><code>{hashes[key]}</code><button type="button" className="utility-chip" aria-label={`Copy ${algorithm}`} onClick={() => void copyDigest(algorithm, hashes[key])}>{copied === algorithm ? <Check size={14}/> : <Copy size={14}/>}<span>{copied === algorithm ? "Copied" : "Copy"}</span></button></div>; })}
        </div>
      )}
      {hashes && <div className="utility-chem-field"><label htmlFor="expected-sha256">Compare expected SHA-256</label><input id="expected-sha256" aria-label="Expected SHA-256" value={expected} onChange={event => setExpected(event.target.value)} placeholder="Paste a 64-character SHA-256 digest"/><span role="status" className={comparison === "match" ? "checksum-match" : comparison === "mismatch" ? "checksum-mismatch" : ""}>{comparison === "match" ? "Digest matches" : comparison === "mismatch" ? "Digest does not match" : expected ? "Enter a valid 64-character hexadecimal digest" : ""}</span></div>}
      <small>SHA-256 and SHA-512 are recommended for verification. SHA-1 is included for legacy comparison only. Files are processed locally and are never uploaded; the in-memory limit is 64 MiB.</small>
    </div>
  );
}
