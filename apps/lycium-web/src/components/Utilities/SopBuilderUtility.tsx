"use client";

import React, { useEffect, useState } from "react";

interface SopStep {
  id: string;
  text: string;
  done: boolean;
}

const STORAGE_KEY = "lycium_sop_builder_v1";

export function SopBuilderUtility() {
  const [title, setTitle] = useState("Weekly Release Checklist");
  const [owner, setOwner] = useState("Engineering");
  const [steps, setSteps] = useState<SopStep[]>([
    { id: "1", text: "Run TypeScript & unit tests", done: false },
    { id: "2", text: "Verify production build", done: false },
  ]);
  const [newStep, setNewStep] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.title === "string") setTitle(p.title);
        if (typeof p.owner === "string") setOwner(p.owner);
        if (Array.isArray(p.steps)) setSteps(p.steps);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, owner, steps }));
    } catch {
      // ignore
    }
  }, [title, owner, steps]);

  const addStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStep.trim()) return;
    setSteps((prev) => [...prev, { id: crypto.randomUUID(), text: newStep.trim(), done: false }]);
    setNewStep("");
  };

  const exportMarkdown = async () => {
    const md = `# ${title}\n**Owner:** ${owner}\n\n${steps.map((s, i) => `${i + 1}. [${s.done ? "x" : " "}] ${s.text}`).join("\n")}`;
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-3 flex-1">
          <div className="min-w-[200px] flex-1">
            <label className="mb-1 block text-xs text-slate-500">SOP Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="w-40">
            <label className="mb-1 block text-xs text-slate-500">Owner</label>
            <input type="text" value={owner} onChange={(e) => setOwner(e.target.value)} className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
        </div>
        <button type="button" onClick={exportMarkdown} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
          {copied ? "Copied Markdown!" : "Copy Markdown"}
        </button>
      </div>

      <form onSubmit={addStep} className="flex gap-2">
        <input
          type="text"
          placeholder="Add procedure step..."
          value={newStep}
          onChange={(e) => setNewStep(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Step
        </button>
      </form>

      <ol className="space-y-2">
        {steps.map((s, idx) => (
          <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-400">{idx + 1}.</span>
              <input type="checkbox" checked={s.done} onChange={() => setSteps((prev) => prev.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
              <span className={s.done ? "line-through text-slate-400" : ""}>{s.text}</span>
            </label>
            <button type="button" onClick={() => setSteps((prev) => prev.filter((x) => x.id !== s.id))} className="text-xs text-slate-400 hover:text-rose-500">
              ×
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
