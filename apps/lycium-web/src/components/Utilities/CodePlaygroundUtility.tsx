"use client";

import React, { useState } from "react";

export function CodePlaygroundUtility() {
  const [html, setHtml] = useState(`<div class="box">\n  <h2>Hello Lycium</h2>\n  <p>Edit HTML, CSS, or JS.</p>\n</div>`);
  const [css, setCss] = useState(`.box { font-family: sans-serif; padding: 16px; border-radius: 8px; background: #f0f4ff; color: #171717; }`);
  const [js, setJs] = useState(`console.log("Playground ready");`);

  const srcDoc = `<!doctype html><html><head><style>${css}</style></head><body>${html}<script>${js}<\/script></body></html>`;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">HTML</label>
          <textarea rows={8} value={html} onChange={(e) => setHtml(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">CSS</label>
          <textarea rows={8} value={css} onChange={(e) => setCss(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">JavaScript</label>
          <textarea rows={8} value={js} onChange={(e) => setJs(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800">
        <div className="border-b border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 dark:border-slate-800">Live Preview</div>
        <iframe title="Code Playground Preview" sandbox="allow-scripts" srcDoc={srcDoc} className="h-64 w-full bg-white" />
      </div>
    </div>
  );
}
