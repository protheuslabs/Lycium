"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import React, { useEffect, useState } from "react";
import "./memoryPalaceRefinements.css";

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
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [ratings, setRatings] = useState<Record<string, "remembered" | "review">>({});
  const [hydrated, setHydrated] = useState(false);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loci));
    } catch {
      // ignore
    }
  }, [loci, hydrated]);

  const addLocus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || !fact.trim()) return;
    setLoci((prev) => [...prev, { id: crypto.randomUUID(), location: location.trim(), cue: cue.trim(), fact: fact.trim() }]);
    setLocation("");
    setCue("");
    setFact("");
  };

  return (
    <div className="memory-palace">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy memory route" text={loci.map((l, i) => `${i + 1}. ${l.location} · ${l.cue}\n${l.fact}`).join("\n\n")}/></div>
      <div className="memory-palace-toolbar">
        <span>{loci.length} memory stations{quizMode ? ` · ${Object.keys(ratings).length} reviewed` : ""}</span>
        <button
          type="button"
          onClick={() => { setQuizMode((q) => !q); setRevealedIds([]); setRatings({}); }}
        >
          {quizMode ? "Show Facts" : "Recall Quiz Mode"}
        </button>
      </div>

      <form onSubmit={addLocus} className="memory-palace-form">
        <input aria-label="Memory location" type="text" placeholder="Location (e.g. Sofa)" value={location} onChange={(e) => setLocation(e.target.value)} />
        <input aria-label="Visual cue" type="text" placeholder="Visual cue..." value={cue} onChange={(e) => setCue(e.target.value)} />
        <input aria-label="Fact to remember" type="text" placeholder="Fact to remember..." value={fact} onChange={(e) => setFact(e.target.value)} />
        <button type="submit" disabled={!location.trim() || !fact.trim()}>Add station</button>
      </form>

      <div className="memory-palace-grid">
        {loci.map((l, idx) => (
          <article key={l.id} className="memory-palace-card">
            <div className="memory-palace-card-heading">
              <span>Station {idx + 1} · {l.location}</span>
              <button type="button" onClick={() => { setLoci((prev) => prev.filter((x) => x.id !== l.id)); setRevealedIds((prev) => prev.filter((id) => id !== l.id)); setRatings((prev) => { const next = { ...prev }; delete next[l.id]; return next; }); }} aria-label={`Remove ${l.location}`}>×</button>
            </div>
            {l.cue && <div className="memory-palace-cue">Visual cue · {l.cue}</div>}
            {quizMode && !revealedIds.includes(l.id) ? <button type="button" className="memory-palace-reveal" onClick={() => setRevealedIds((prev) => [...prev, l.id])}>Recall the fact · Reveal</button> : <p className="memory-palace-fact">{l.fact}</p>}
            {quizMode && revealedIds.includes(l.id) && <div className="memory-palace-rating"><button type="button" aria-pressed={ratings[l.id] === "remembered"} onClick={() => setRatings((prev) => ({ ...prev, [l.id]: "remembered" }))}>Remembered</button><button type="button" aria-pressed={ratings[l.id] === "review"} onClick={() => setRatings((prev) => ({ ...prev, [l.id]: "review" }))}>Review again</button></div>}
          </article>
        ))}
      </div>
    </div>
  );
}
