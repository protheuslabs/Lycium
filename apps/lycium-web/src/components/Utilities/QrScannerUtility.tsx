"use client";

import { useRef, useState } from "react";
import { Copy, Download, Upload, X } from "lucide-react";
import "./qrScannerRefinements.css";

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

export function QrScannerUtility() {
  const scanVersion = useRef(0);
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const version = ++scanVersion.current;
    setError(null);
    setResults([]);
    setCopied(null);
    setScanning(true);

    if (!file.type.startsWith("image/")) { setError("Choose an image file."); setScanning(false); return; }
    if (file.size > 20 * 1024 * 1024) { setError("Image must be 20 MB or smaller."); setScanning(false); return; }

    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
    if (!Detector) {
      setError("Your browser does not support the built-in BarcodeDetector API. Try Chrome/Edge on desktop or Android.");
      setScanning(false);
      return;
    }

    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      if (version !== scanVersion.current) return;
      if (bitmap.width * bitmap.height > 32_000_000 || bitmap.width > 32767 || bitmap.height > 32767) throw new Error("Choose an image within 32 megapixels and 32,767 pixels per side.");
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      if (version !== scanVersion.current) return;
      if (codes.length === 0) {
        setError("No QR code detected in this image.");
      } else {
        setResults([...new Set(codes.map((code) => code.rawValue))]);
      }
    } catch (err) {
      if (version === scanVersion.current) setError(err instanceof Error ? err.message : "Failed to scan QR code.");
    } finally {
      bitmap?.close();
      if (version === scanVersion.current) setScanning(false);
    }
  };

  const copyResult = async (result: string, index: number) => {
    try { await navigator.clipboard.writeText(result); setCopied(index); window.setTimeout(() => setCopied(null), 1500); }
    catch { setError("Clipboard access is unavailable in this browser."); }
  };

  const downloadResult = (result: string, index: number) => {
    const url = URL.createObjectURL(new Blob([result], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `qr-scan-${index + 1}.txt`; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="qr-scanner" onPaste={event => {
      const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith("image/"));
      if (file && !scanning) { event.preventDefault(); void handleFile(file); }
    }}>
      <div className={`qr-scanner-upload${dragging ? " is-dragging" : ""}`}
        onDragOver={(event) => { event.preventDefault(); if (!scanning) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!scanning) void handleFile(event.dataTransfer.files[0]); }}>
        <div className="qr-scanner-upload-heading"><span><Upload size={17}/></span><label htmlFor="qr-image-upload">Drop a QR image or choose a file</label></div>
        <input id="qr-image-upload" type="file" accept="image/*" onChange={(event) => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }} disabled={scanning} />
        <small>Decoded in this browser · up to 20 MB and 32 megapixels · paste an image while the file input is focused</small>
        {scanning && <span role="status">Scanning image…</span>}
        {(scanning || results.length > 0 || error) && <button type="button" onClick={() => { scanVersion.current += 1; setScanning(false); setResults([]); setError(null); setCopied(null); }}>{scanning ? "Cancel scan" : "Clear scan"}</button>}
      </div>

      {error && <div className="qr-scanner-error" role="alert"><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError(null)}><X size={14}/></button></div>}

      {results.map((result, index) => <div className="qr-scanner-result" key={`${index}-${result}`}>
        <div className="qr-scanner-result-header">
          <span>QR result {index + 1} of {results.length}</span>
          <div><button type="button" onClick={() => void copyResult(result, index)}><Copy size={13}/>{copied === index ? "Copied" : "Copy"}</button><button type="button" onClick={() => downloadResult(result, index)}><Download size={13}/>Save text</button></div>
        </div>
        <pre>{result}</pre>
      </div>)}
    </div>
  );
}
