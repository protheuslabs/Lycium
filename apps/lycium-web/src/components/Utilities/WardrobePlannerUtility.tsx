"use client";

import React, { useEffect, useState } from "react";
import { captureRemoval, restoreRemovals, type RemovedRow } from "./localListUndo";
import { checklistCsv, downloadChecklistCsv } from "./dec31LifeModel";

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
  const [removed, setRemoved] = useState<RemovedRow<ClothingItem>[]>([]);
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
    <div className="utility-chemistry">
      <form onSubmit={addItem} className="utility-chemistry">
        <label className="utility-chem-field"><span>Clothing item</span><input
          type="text"
          aria-label="Clothing item"
          placeholder="Clothing item..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        /></label>
        <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Category</span><select
          aria-label="Clothing category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ClothingItem["category"])}
        >
          <option value="Top">Top</option>
          <option value="Bottom">Bottom</option>
          <option value="Outerwear">Outerwear</option>
          <option value="Shoes">Shoes</option>
          <option value="Accessory">Accessory</option>
        </select></label>
        <label className="utility-chem-field"><span>Season</span><select
          aria-label="Clothing season"
          value={season}
          onChange={(e) => setSeason(e.target.value as ClothingItem["season"])}
        >
          <option value="All">All Seasons</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
        </select></label>
        </div>
        <div className="utility-row-actions"><button type="submit" disabled={!ready || !name.trim()} className="utility-primary-button">
          {editing ? "Save item" : "Add Item"}
        </button>
        {editing && <button type="button" className="utility-chip" onClick={() => { setEditing(null); setName(""); }}>Cancel edit</button>}
        </div>
      </form>
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Search wardrobe</span><input value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Filter clothing category</span><select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">All categories</option>{["Top","Bottom","Outerwear","Shoes","Accessory"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="utility-chem-field"><span>Filter season</span><select value={seasonFilter} onChange={e => setSeasonFilter(e.target.value)}><option value="">Any season</option><option>Warm</option><option>Cold</option></select></label>
      </div>
      <p role="status">{visible.length} of {items.length} clothing items</p>
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="utility-chip" disabled={!ready || !visible.length} onClick={() => downloadChecklistCsv("lycium-wardrobe-matching.csv", checklistCsv([["Clothing item", "Category", "Season"], ...visible.map(item => [item.name, item.category, item.season])]))}>Export matching items</button>
        {removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setItems(current => restoreRemovals(current, removed)); setRemoved([]); }}>Undo removed items ({removed.length})</button>}
      </div>
      {visible.length === 0 && <p>No matching clothing items.</p>}

      <div className="utility-list-card">
        {visible.map((item) => (
          <div
            key={item.id}
            className="utility-list-row"
          >
            <div style={{minWidth:0,flex:1,overflowWrap:"anywhere"}}>
              <div style={{fontWeight:600}}>{item.name}</div>
              <div style={{color:"var(--lycium-color-text-muted)",fontSize:".78rem"}}>
                {item.category} · {item.season}
              </div>
            </div>
            <div className="utility-row-actions">
            <button type="button" className="utility-chip" disabled={!ready} aria-label={`Edit ${item.name}`} onClick={() => { setEditing(item.id); setName(item.name); setCategory(item.category); setSeason(item.season); }}>Edit</button>
            <button
              aria-label={`Remove ${item.name}`}
              disabled={!ready}
              type="button"
              onClick={() => { setRemoved(current => [...current, captureRemoval(items, item)]); setItems((prev) => prev.filter((x) => x.id !== item.id)); if (editing === item.id) { setEditing(null); setName(""); } }}
              className="utility-chip"
            >
              Remove
            </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
