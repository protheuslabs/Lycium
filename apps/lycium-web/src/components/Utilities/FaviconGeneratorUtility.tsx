"use client";

import React, { useState } from "react";

function downloadCanvasPng(text: string, bg: string, fg: string, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = fg;
  ctx.font = `bold ${Math.round(size * 0.56)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text.slice(0, 2), size / 2, size / 2 + size * 0.03);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `favicon-${size}x${size}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}

export function FaviconGeneratorUtility() {
  const [glyph, setGlyph] = useState("L");
  const [bgColor, setBgColor] = useState("#2563eb");
  const [fgColor, setFgColor] = useState("#ffffff");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1 block text-xs text-slate-500">Letter / Emoji</label>
          <input
            type="text"
            maxLength={2}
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
                fontSize: Math.round(Math.min(size, 64) * 0.56),
              }}
            >
              {glyph.slice(0, 2)}
            </div>
            <span className="text-xs text-slate-500">{size} × {size} px</span>
            <button
              type="button"
              onClick={() => downloadCanvasPng(glyph, bgColor, fgColor, size)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Download PNG
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
