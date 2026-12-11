"use client";

import React, { useState } from "react";

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

export function QrScannerUtility() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);

    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
    if (!Detector) {
      setError("Your browser does not support the built-in BarcodeDetector API. Try Chrome/Edge on desktop or Android.");
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      if (codes.length === 0) {
        setError("No QR code detected in this image.");
      } else {
        setResult(codes.map((c) => c.rawValue).join("\n"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan QR code.");
    }
  };

  const copyResult = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Upload an image containing a QR code</label>
        <input type="file" accept="image/*" onChange={handleFile} className="text-sm" />
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {result && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Decoded Content</span>
            <button type="button" onClick={copyResult} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium dark:border-slate-700">
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">{result}</pre>
        </div>
      )}
    </div>
  );
}
