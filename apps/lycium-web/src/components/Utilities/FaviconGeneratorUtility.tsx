"use client";

import React, { useState } from "react";
import { createFaviconSvg, faviconGlyph, faviconFontSize, type FaviconShape } from "./faviconModel";

function downloadCanvasPng(text: string, bg: string, fg: string, size: number, shape: FaviconShape) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = bg;
  if (shape === "circle") { ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.fill(); }
  else if (shape === "rounded") { ctx.beginPath(); ctx.roundRect(0, 0, size, size, size * 0.22); ctx.fill(); }
  else ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = fg;
  ctx.font = `bold ${faviconFontSize(text, size)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(faviconGlyph(text), size / 2, size / 2 + size * 0.03, size * 0.9);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `favicon-${size}x${size}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export function FaviconGeneratorUtility() {
  const [glyph, setGlyph] = useState("L");
  const [bgColor, setBgColor] = useState("#2563eb");
  const [fgColor, setFgColor] = useState("#ffffff");
  const [shape, setShape] = useState<FaviconShape>("rounded");
  const label = faviconGlyph(glyph);
  const downloadSvg = () => {
    if (!label) return;
    const blob = new Blob([createFaviconSvg(glyph, bgColor, fgColor, shape)], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "favicon.svg"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1 block text-xs text-slate-500">Letter / Emoji</label>
          <input
            type="text"
            aria-label="Letter / Emoji"
            maxLength={64}
            value={glyph}
            onChange={(e) => setGlyph(e.target.value)}
            className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-center text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-500">Background</label>
          <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-500">Foreground</label>
          <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div><strong>Browser tab preview</strong><div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800"><span aria-hidden="true" style={{ width: 20, height: 20, display: "grid", placeItems: "center", borderRadius: shape === "circle" ? "50%" : shape === "rounded" ? 5 : 0, backgroundColor: bgColor, color: fgColor, fontWeight: 700, fontSize: faviconFontSize(glyph, 20) }}>{label}</span>My website</div></div>
        <div><span className="mb-1 block text-xs text-slate-500">Icon shape</span><div className="flex gap-2" role="group" aria-label="Icon shape">{(["square", "rounded", "circle"] as const).map(option => <button key={option} type="button" aria-pressed={shape === option} onClick={() => setShape(option)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs capitalize dark:border-slate-700">{option}</button>)}</div></div>
      </div>

      {!label && <p role="status">Enter a letter or emoji before downloading.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        {[16, 32, 180].map((size) => (
          <div key={size} className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div
              className="flex items-center justify-center rounded-lg font-bold shadow-sm"
              style={{
                width: Math.min(size, 64),
                height: Math.min(size, 64),
                backgroundColor: bgColor,
                color: fgColor,
                fontSize: faviconFontSize(glyph, Math.min(size, 64)),
                borderRadius: shape === "circle" ? "50%" : shape === "rounded" ? "22%" : 0,
              }}
            >
              {label}
            </div>
            <span className="text-xs text-slate-500">{size} × {size} px</span>
            <button
              type="button"
              disabled={!label}
              onClick={() => downloadCanvasPng(glyph, bgColor, fgColor, size, shape)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Download PNG
            </button>
          </div>
        ))}
      </div>
      <button type="button" disabled={!label} onClick={downloadSvg} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Download scalable SVG</button>
    </div>
  );
}
