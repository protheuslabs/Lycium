"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import "./ideaIncubatorRefinements.css";

interface Idea {
  id: string;
  title: string;
  stage: "Raw" | "Exploring" | "Ready";
  impact: number;
  effort: number;
}

const STORAGE_KEY = "lycium_idea_incubator_v1";

export function IdeaIncubatorUtility() {
  const [listQuery, setListQuery] = useState("");
  const [ideas, setIdeas] = useState<Idea[]>([
    { id: "1", title: "Interactive flashcards for anatomy", stage: "Exploring", impact: 5, effort: 2 },
    { id: "2", title: "Weekly study group matcher", stage: "Raw", impact: 4, effort: 3 },
  ]);
  const [title, setTitle] = useState("");
  const [impact, setImpact] = useState(4);
  const [effort, setEffort] = useState(2);
  const [stageFilter, setStageFilter] = useState<"All" | Idea["stage"]>("All");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setIdeas(parsed);
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ideas));
    } catch {
      // ignore
    }
  }, [ideas, hydrated]);

  const addIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIdeas((prev) => [{ id: crypto.randomUUID(), title: title.trim(), stage: "Raw", impact, effort }, ...prev]);
    setTitle("");
  };

  const counts = ideas.reduce<Record<Idea["stage"], number>>((result, idea) => { result[idea.stage] += 1; return result; }, { Raw: 0, Exploring: 0, Ready: 0 });
  const sorted = [...ideas].filter((idea) => stageFilter === "All" || idea.stage === stageFilter).sort((a, b) => b.impact / b.effort - a.impact / a.effort);

  return (
    <div className="idea-incubator">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy ranked ideas" text={[...ideas].sort((a, b) => b.impact / Math.max(1, b.effort) - a.impact / Math.max(1, a.effort)).map(i => `${i.title} · ${i.stage} · impact ${i.impact}, effort ${i.effort}`).join("\n")}/></div>
      <section className="idea-incubator-summary" aria-label="Idea pipeline totals">
        <span><strong>{ideas.length}</strong> ideas</span><span><strong>{counts.Raw}</strong> raw</span><span><strong>{counts.Exploring}</strong> exploring</span><span><strong>{counts.Ready}</strong> ready</span>
      </section>
      <form onSubmit={addIdea} className="idea-incubator-form">
        <input
          type="text"
          placeholder="New idea..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <label className="text-xs text-slate-500">
          Impact:
          <select value={impact} onChange={(e) => setImpact(Number(e.target.value))} className="ml-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-500">
          Effort:
          <select value={effort} onChange={(e) => setEffort(Number(e.target.value))} className="ml-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Idea
        </button>
      </form>

      <div className="idea-incubator-toolbar" role="group" aria-label="Filter ideas by stage">
        {(["All", "Raw", "Exploring", "Ready"] as const).map((stage) => <button key={stage} type="button" aria-pressed={stageFilter === stage} onClick={() => setStageFilter(stage)}>{stage}</button>)}
      </div>
      <div className="idea-incubator-list">
        {sorted.length === 0 && <p className="idea-incubator-empty">No ideas in this stage yet.</p>}
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={sorted.filter(item => matchesUtilitySearch(listQuery, item.title, item.stage)).length} label="Ideas search"/>
          {sorted.filter(item => matchesUtilitySearch(listQuery, item.title, item.stage)).map((idea) => (
          <article key={idea.id} className="idea-incubator-card">
            <div>
              <div className="font-medium">{idea.title}</div>
              <div className="text-xs text-slate-500">
                Impact {idea.impact}/5 · Effort {idea.effort}/5 · Score {(idea.impact / idea.effort).toFixed(1)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select aria-label={`Stage for ${idea.title}`}
                value={idea.stage}
                onChange={(e) =>
                  setIdeas((prev) => prev.map((x) => (x.id === idea.id ? { ...x, stage: e.target.value as Idea["stage"] } : x)))
                }
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Raw">Raw</option>
                <option value="Exploring">Exploring</option>
                <option value="Ready">Ready</option>
              </select>
              <button type="button" aria-label={`Remove ${idea.title}`} onClick={() => setIdeas((prev) => prev.filter((x) => x.id !== idea.id))} className="text-xs text-slate-400 hover:text-rose-500">
                ×
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
