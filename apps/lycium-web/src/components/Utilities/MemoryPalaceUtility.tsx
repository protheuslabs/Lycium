"use client";

import React, { useEffect, useState } from "react";

interface Locus {
  id: string;
  location: string;
  cue: string;
  fact: string;
}

const STORAGE_KEY = "lycium_memory_palace_v1";

export function MemoryPalaceUtility() {
  const [loci, setLoci] = useState<Locus[]>([
    { id: "1", location: "Front Door", cue: "Glowing golden key", fact: "ATP is the primary energy currency of the cell" },
    { id: "2", location: "Kitchen Table", cue: "Spinning DNA double helix", fact: "A pairs with T, C pairs with G" },
  ]);
  const [location, setLocation] = useState("");
  const [cue, setCue] = useState("");
  const [fact, setFact] = useState("");
  const [quizMode, setQuizMode] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLoci(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loci));
    } catch {
      // ignore
    }
  }, [loci]);

  const addLocus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || !fact.trim()) return;
    setLoci((prev) => [...prev, { id: crypto.randomUUID(), location: location.trim(), cue: cue.trim(), fact: fact.trim() }]);
    setLocation("");
    setCue("");
    setFact("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <span className="text-sm font-medium">{loci.length} memory stations</span>
        <button
          type="button"
          onClick={() => setQuizMode((q) => !q)}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          {quizMode ? "Show Facts" : "Recall Quiz Mode"}
        </button>
      </div>

      <form onSubmit={addLocus} className="grid gap-2 sm:grid-cols-4">
        <input type="text" placeholder="Location (e.g. Sofa)" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <input type="text" placeholder="Visual cue..." value={cue} onChange={(e) => setCue(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <input type="text" placeholder="Fact to remember..." value={fact} onChange={(e) => setFact(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Add Station</button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {loci.map((l, idx) => (
          <div key={l.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="font-semibold">#{idx + 1} · {l.location}</span>
              <button type="button" onClick={() => setLoci((prev) => prev.filter((x) => x.id !== l.id))} className="text-xs text-slate-400 hover:text-rose-500">×</button>
            </div>
            {l.cue && <div className="mt-1 text-xs text-indigo-600 dark:text-indigo-400">Cue: {l.cue}</div>}
            <p className={`mt-2 text-xs ${quizMode ? "blur-sm hover:blur-none transition-all cursor-pointer" : "text-slate-600 dark:text-slate-300"}`}>
              {l.fact}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
