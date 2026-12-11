"use client";

import React, { useState } from "react";

interface Cell {
  id: string;
  type: "code" | "markdown";
  content: string;
  output?: string;
}

export function NotebookStudioUtility() {
  const [cells, setCells] = useState<Cell[]>([
    { id: "1", type: "markdown", content: "# Interactive Notebook\nWrite notes in Markdown and run JavaScript cells below." },
    { id: "2", type: "code", content: "const nums = [1, 2, 3, 4, 5];\nconst sum = nums.reduce((a, b) => a + b, 0);\nreturn `Sum = ${sum}, Mean = ${sum / nums.length}`;", output: "Sum = 15, Mean = 3" },
  ]);

  const runCell = (id: string) => {
    setCells((prev) =>
      prev.map((c) => {
        if (c.id !== id || c.type !== "code") return c;
        try {
          const fn = new Function(c.content);
          const res = fn();
          return { ...c, output: res === undefined ? "undefined" : typeof res === "object" ? JSON.stringify(res, null, 2) : String(res) };
        } catch (err) {
          return { ...c, output: `Error: ${err instanceof Error ? err.message : String(err)}` };
        }
      })
    );
  };

  const addCell = (type: "code" | "markdown") => {
    setCells((prev) => [...prev, { id: crypto.randomUUID(), type, content: type === "code" ? "return 2 + 2;" : "## Section" }]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        <button type="button" onClick={() => addCell("code")} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">+ Code Cell</button>
        <button type="button" onClick={() => addCell("markdown")} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Markdown Cell</button>
        <button type="button" onClick={() => cells.forEach((c) => c.type === "code" && runCell(c.id))} className="ml-auto rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">
          Run All
        </button>
      </div>

      <div className="space-y-3">
        {cells.map((c, idx) => (
          <div key={c.id} className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
              <span>[{idx + 1}] {c.type === "code" ? "JavaScript" : "Markdown"}</span>
              <div className="flex gap-2">
                {c.type === "code" && (
                  <button type="button" onClick={() => runCell(c.id)} className="rounded bg-blue-600 px-2.5 py-0.5 text-white hover:bg-blue-700">Run</button>
                )}
                <button type="button" onClick={() => setCells((p) => p.filter((x) => x.id !== c.id))} className="text-neutral-400 hover:text-rose-500">×</button>
              </div>
            </div>
            <textarea
              rows={c.type === "code" ? 4 : 2}
              value={c.content}
              onChange={(e) => setCells((p) => p.map((x) => (x.id === c.id ? { ...x, content: e.target.value } : x)))}
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 font-mono text-xs dark:border-neutral-800 dark:bg-neutral-950"
            />
            {c.output !== undefined && (
              <pre className="mt-2 overflow-auto rounded-lg bg-neutral-100 p-2.5 font-mono text-xs dark:bg-neutral-950">{c.output}</pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
