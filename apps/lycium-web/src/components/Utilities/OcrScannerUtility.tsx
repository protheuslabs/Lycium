"use client";

import React, { useState } from "react";

interface TextDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

export function OcrScannerUtility() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setStatus(null);

    const Detector = (window as unknown as { TextDetector?: new () => TextDetectorLike }).TextDetector;
    if (!Detector) {
      setStatus("Built-in browser TextDetector API is not available here. You can still view the image and transcribe notes below.");
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector();
      const blocks = await detector.detect(bitmap);
      if (blocks.length === 0) {
        setStatus("No text blocks detected.");
      } else {
        setText(blocks.map((b) => b.rawValue).join("\n"));
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "OCR detection failed.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium">Upload an image to scan for text locally</label>
        <input type="file" accept="image/*" onChange={handleFile} className="text-sm" />
        {status && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{status}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {previewUrl && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <img src={previewUrl} alt="OCR source" className="max-h-80 w-full object-contain" />
          </div>
        )}
        <textarea
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Extracted text will appear here..."
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
      </div>
    </div>
  );
}
