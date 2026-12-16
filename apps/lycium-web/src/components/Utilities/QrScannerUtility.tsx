"use client";

import React, { useState } from "react";
import { Copy, Download, X } from "lucide-react";
import "./qrScannerRefinements.css";

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

export function QrScannerUtility() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [scanning, setScanning] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setScanning(true);

    if (!file.type.startsWith("image/")) { setError("Choose an image file."); setScanning(false); input.value = ""; return; }
    if (file.size > 20 * 1024 * 1024) { setError("Image must be 20 MB or smaller."); setScanning(false); input.value = ""; return; }

    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
    if (!Detector) {
      setError("Your browser does not support the built-in BarcodeDetector API. Try Chrome/Edge on desktop or Android.");
      setScanning(false);
      input.value = "";
      return;
    }

    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      if (codes.length === 0) {
        setError("No QR code detected in this image.");
      } else {
        setResult(codes.map((c) => c.rawValue).join("\n"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan QR code.");
    } finally {
      bitmap?.close();
      setScanning(false);
      input.value = "";
    }
  };

  const copyResult = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(result); setCopied(true); window.setTimeout(() => setCopied(false), 1500); }
    catch { setError("Clipboard access is unavailable in this browser."); }
  };

  const downloadResult = () => {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "qr-scan-result.txt"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="qr-scanner">
      <div className="qr-scanner-upload">
        <label htmlFor="qr-image-upload">Upload an image containing a QR code</label>
        <input id="qr-image-upload" type="file" accept="image/*" onChange={handleFile} disabled={scanning} />
        <small>Images are decoded in this browser; maximum file size is 20 MB.</small>
        {scanning && <span role="status">Scanning image…</span>}
      </div>

      {error && <div className="qr-scanner-error" role="alert"><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError(null)}><X size={14}/></button></div>}

      {result && (
        <div className="qr-scanner-result">
          <div className="qr-scanner-result-header">
            <span>Decoded content</span>
            <div><button type="button" onClick={copyResult}><Copy size={13}/>{copied ? "Copied" : "Copy"}</button><button type="button" onClick={downloadResult}><Download size={13}/>Save text</button></div>
          </div>
          <pre>{result}</pre>
        </div>
      )}
    </div>
  );
}
