"use client";

import "./utilityRefinement.css";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Upload } from "lucide-react";
import { compareDigest, formatByteSize, MAX_CHECKSUM_FILE_BYTES, parseExpectedSha256Manifest } from "./fileChecksumModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";
import "./fileChecksumRefinements.css";

async function digestHex(algo: "SHA-256" | "SHA-512" | "SHA-1", buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function FileChecksumUtility() {
  const [fileName, setFileName] = useState("");
  const [hashes, setHashes] = useState<{ sha256: string; sha512: string; sha1: string } | null>(null);
  const [algorithm, setAlgorithm] = useState<"SHA-256" | "SHA-512">("SHA-256");
  const [expected, setExpected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [draggingFile, setDraggingFile] = useState(false);
  const [manifestStatus, setManifestStatus] = useState("");

  const comparison = useMemo(() => hashes
    ? compareDigest(expected, algorithm === "SHA-256" ? hashes.sha256 : hashes.sha512, algorithm === "SHA-256" ? 64 : 128)
    : "invalid", [expected, hashes, algorithm]);
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(""); setHashes(null); setExpected(""); setFileName(`${file.name} (${formatByteSize(file.size)})`); setFileInfo({ name: file.name, size: file.size });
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
  const downloadManifest = () => {
    if (!hashes || !fileInfo) return;
    const manifest = { file: fileInfo.name, sizeBytes: fileInfo.size, hashes: { "SHA-256": hashes.sha256, "SHA-512": hashes.sha512, "SHA-1": hashes.sha1 } };
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `${fileInfo.name}.checksums.json`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry utility-refined checksum-workspace">
      <label
        className={`utility-chem-action checksum-file-select${draggingFile ? " is-dragging" : ""}`}
        onDragEnter={event => { event.preventDefault(); if (!busy) setDraggingFile(true); }}
        onDragOver={event => event.preventDefault()}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDraggingFile(false); }}
        onDrop={event => { event.preventDefault(); setDraggingFile(false); if (!busy) void handleFile(event.dataTransfer.files[0]); }}
      >
        <span className="checksum-drop-icon"><Upload size={18} /></span>
        <strong>{draggingFile ? "Drop file to hash" : "Choose a file or drop it here"}</strong>
        <small>SHA-256, SHA-512, and SHA-1 · processed on this device</small>
        <input type="file" hidden disabled={busy} aria-label="Select file to hash" onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>

      {fileName && <div className="checksum-file-summary"><strong>{fileName}</strong>{busy && <span role="status">Hashing locally…</span>}<button type="button" className="utility-chip" disabled={busy} onClick={() => { setFileName(""); setHashes(null); setExpected(""); setFileInfo(null); setError(""); setManifestStatus(""); setCopied(""); }}>Clear file</button></div>}
      {error && <p role="alert">{error}</p>}

      {hashes && (
        <div className="utility-list-card checksum-digests">
          {(["SHA-256", "SHA-512", "SHA-1"] as const).map((algorithm) => { const key = algorithm.toLowerCase().replace("-", "") as "sha256" | "sha512" | "sha1"; return <div key={algorithm}><strong>{algorithm}</strong><code>{hashes[key]}</code><button type="button" className="utility-chip" aria-label={`Copy ${algorithm}`} onClick={() => void copyDigest(algorithm, hashes[key])}>{copied === algorithm ? <Check size={14}/> : <Copy size={14}/>}<span>{copied === algorithm ? "Copied" : "Copy"}</span></button></div>; })}
          <button type="button" className="utility-chip" disabled={!fileInfo || /[\r\n\\]/.test(fileInfo.name)} onClick={() => fileInfo && void copyDigest("SHA-256 line", `${hashes.sha256}  ${fileInfo.name}`)}>{copied === "SHA-256 line" ? "Copied" : "Copy sha256sum line"}</button>
          <button type="button" className="utility-chip checksum-manifest" onClick={downloadManifest}><Download size={14}/> Download checksum manifest</button>
        </div>
      )}
      {hashes && <div className="utility-chem-field"><label>Digest algorithm <select value={algorithm} onChange={event => { setAlgorithm(event.target.value as typeof algorithm); setExpected(""); }}><option>SHA-256</option><option>SHA-512</option></select></label><label htmlFor="expected-sha256">Compare expected {algorithm}</label><input id="expected-sha256" aria-label={`Expected ${algorithm}`} value={expected} onChange={event => { setExpected(event.target.value); setManifestStatus(""); }} placeholder={`Paste a ${algorithm === "SHA-256" ? 64 : 128}-character digest`}/>{algorithm === "SHA-256" && <label className="utility-chip checksum-manifest-input"><Upload size={14}/> Load JSON manifest or .sha256 file<input type="file" hidden accept=".json,.sha256,.sha256sum,.txt,application/json,text/plain" aria-label="Load checksum manifest" onChange={event => { const file = event.target.files?.[0]; event.currentTarget.value = ""; if (!file) return; void file.text().then(contents => { const digest = parseExpectedSha256Manifest(contents); setExpected(digest); setManifestStatus(`Loaded SHA-256 from ${file.name}.`); }).catch(cause => setError(cause instanceof Error ? cause.message : "Could not read checksum file.")); }}/></label>}{manifestStatus && <small role="status">{manifestStatus}</small>}<span role="status" className={comparison === "match" ? "checksum-match" : comparison === "mismatch" ? "checksum-mismatch" : ""}>{comparison === "match" ? "Digest matches" : comparison === "mismatch" ? "Digest does not match" : expected ? `Enter a valid ${algorithm === "SHA-256" ? 64 : 128}-character hexadecimal digest` : ""}</span></div>}
      <small>SHA-256 and SHA-512 are recommended for verification. SHA-1 is included for legacy comparison only. Files are processed locally and are never uploaded; the in-memory limit is 64 MiB.</small>
    </div>
  );
}
