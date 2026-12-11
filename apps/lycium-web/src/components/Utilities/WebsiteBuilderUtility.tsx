"use client";

import React, { useState } from "react";

interface Section {
  id: string;
  kind: "hero" | "features" | "cta" | "footer";
  heading: string;
  body: string;
}

export function WebsiteBuilderUtility() {
  const [sections, setSections] = useState<Section[]>([
    { id: "1", kind: "hero", heading: "Build faster with Lycium", body: "A modern, browser-local toolkit for students and creators." },
    { id: "2", kind: "features", heading: "Everything in one place", body: "Calculators, studios, flashcards, and code sandboxes." },
    { id: "3", kind: "cta", heading: "Get started today", body: "Free and open in your browser." },
  ]);

  const addSection = (kind: Section["kind"]) => {
    setSections((prev) => [
      ...prev,
      { id: crypto.randomUUID(), kind, heading: `${kind.toUpperCase()} Heading`, body: "Edit this section content." },
    ]);
  };

  const exportHtml = () => {
    const body = sections
      .map((s) => `<section style="padding:48px 24px;text-align:center;border-bottom:1px solid #e5e5e5"><h2>${s.heading}</h2><p>${s.body}</p></section>`)
      .join("\n");
    const html = `<!doctype html><html><body style="margin:0;font-family:system-ui,sans-serif">${body}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "landing-page.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-wrap gap-2">
          {(["hero", "features", "cta", "footer"] as const).map((k) => (
            <button key={k} type="button" onClick={() => addSection(k)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium capitalize dark:border-neutral-700">
              + {k}
            </button>
          ))}
        </div>
        <button type="button" onClick={exportHtml} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
          Export HTML
        </button>
      </div>

      <div className="space-y-3">
        {sections.map((s) => (
          <div key={s.id} className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
              <span className="uppercase font-semibold">{s.kind}</span>
              <button type="button" onClick={() => setSections((p) => p.filter((x) => x.id !== s.id))} className="text-neutral-400 hover:text-rose-500">×</button>
            </div>
            <input
              type="text"
              value={s.heading}
              onChange={(e) => setSections((p) => p.map((x) => (x.id === s.id ? { ...x, heading: e.target.value } : x)))}
              className="mb-2 w-full rounded border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-sm font-semibold dark:border-neutral-700 dark:bg-neutral-800"
            />
            <textarea
              rows={2}
              value={s.body}
              onChange={(e) => setSections((p) => p.map((x) => (x.id === s.id ? { ...x, body: e.target.value } : x)))}
              className="w-full rounded border border-neutral-300 bg-neutral-50 p-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
