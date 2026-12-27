"use client";

import React, { useEffect, useState } from "react";

interface ClothingItem {
  id: string;
  name: string;
  category: "Top" | "Bottom" | "Outerwear" | "Shoes" | "Accessory";
  season: "All" | "Warm" | "Cold";
}

const STORAGE_KEY = "lycium_wardrobe_planner_v1";

export function WardrobePlannerUtility() {
  const [items, setItems] = useState<ClothingItem[]>([
    { id: "1", name: "Navy Hoodie", category: "Outerwear", season: "Cold" },
    { id: "2", name: "White Sneakers", category: "Shoes", season: "All" },
  ]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [seasonFilter, setSeasonFilter] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ClothingItem["category"]>("Top");
  const [season, setSeason] = useState<ClothingItem["season"]>("All");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore
    } finally { setReady(true); }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, ready]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || !name.trim()) return;
    const details = { name: name.trim(), category, season };
    setItems((prev) => editing ? prev.map(item => item.id === editing ? { ...item, ...details } : item) : [...prev, { id: crypto.randomUUID(), ...details }]);
    setEditing(null);
    setName("");
  };

  const visible = items.filter(item => (!query.trim() || item.name.toLowerCase().includes(query.trim().toLowerCase())) &&
    (!categoryFilter || item.category === categoryFilter) && (!seasonFilter || item.season === "All" || item.season === seasonFilter));
  return (
    <div className="space-y-6">
      <form onSubmit={addItem} className="flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="Clothing item"
          placeholder="Clothing item..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          aria-label="Clothing category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ClothingItem["category"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="Top">Top</option>
          <option value="Bottom">Bottom</option>
          <option value="Outerwear">Outerwear</option>
          <option value="Shoes">Shoes</option>
          <option value="Accessory">Accessory</option>
        </select>
        <select
          aria-label="Clothing season"
          value={season}
          onChange={(e) => setSeason(e.target.value as ClothingItem["season"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="All">All Seasons</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
        </select>
        <button type="submit" disabled={!ready || !name.trim()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {editing ? "Save item" : "Add Item"}
        </button>
        {editing && <button type="button" onClick={() => { setEditing(null); setName(""); }}>Cancel edit</button>}
      </form>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Search wardrobe</span><input value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Filter clothing category</span><select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">All categories</option>{["Top","Bottom","Outerwear","Shoes","Accessory"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="utility-chem-field"><span>Filter season</span><select value={seasonFilter} onChange={e => setSeasonFilter(e.target.value)}><option value="">Any season</option><option>Warm</option><option>Cold</option></select></label>
      </div>
      <p role="status">{visible.length} of {items.length} clothing items</p>
      {visible.length === 0 && <p>No matching clothing items.</p>}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="min-w-0 break-words">
              <div className="font-medium text-slate-900 dark:text-white">{item.name}</div>
              <div className="text-xs text-slate-500">
                {item.category} · {item.season}
              </div>
            </div>
            <div className="utility-row-actions">
            <button type="button" disabled={!ready} aria-label={`Edit ${item.name}`} onClick={() => { setEditing(item.id); setName(item.name); setCategory(item.category); setSeason(item.season); }}>Edit</button>
            <button
              aria-label={`Remove ${item.name}`}
              disabled={!ready}
              type="button"
              onClick={() => { setItems((prev) => prev.filter((x) => x.id !== item.id)); if (editing === item.id) { setEditing(null); setName(""); } }}
              className="text-xs text-slate-400 hover:text-rose-500"
            >
              ×
            </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
