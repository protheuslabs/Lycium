"use client";

import React, { useMemo, useState } from "react";

function optimizeSvg(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

export function SvgOptimizerUtility() {
  const [input, setInput] = useState(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">\n  <!-- Sample icon -->\n  <circle cx="12" cy="12" r="10" fill="#2563eb" />\n</svg>`
  );
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => optimizeSvg(input), [input]);
  const origBytes = new Blob([input]).size;
  const optBytes = new Blob([output]).size;
  const savedPct = origBytes > 0 ? Math.max(0, Math.round(((origBytes - optBytes) / origBytes) * 100)) : 0;

  const copyOutput = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadSvg = () => {
    const blob = new Blob([output], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "optimized.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <span>
          Original: <strong>{origBytes} B</strong> → Optimized: <strong>{optBytes} B</strong> ({savedPct}% saved)
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={copyOutput} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
            {copied ? "Copied!" : "Copy SVG"}
          </button>
          <button type="button" onClick={downloadSvg} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700">
            Download
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <textarea
          rows={10}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste SVG markup..."
          className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
        />
        <textarea
          rows={10}
          readOnly
          value={output}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
        />
      </div>
    </div>
  );
}
