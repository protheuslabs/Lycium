"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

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
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setItems((prev) => [...prev, { id: crypto.randomUUID(), name: name.trim(), category, season }]);
    setName("");
  };

  return (
    <div className="space-y-6">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy wardrobe list" text={items.map(i => `${i.name} · ${i.category} · ${i.season}`).join("\n")}/></div>
      <form onSubmit={addItem} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Clothing item..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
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
          value={season}
          onChange={(e) => setSeason(e.target.value as ClothingItem["season"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="All">All Seasons</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
        </select>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Item
        </button>
      </form>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="font-medium text-slate-900 dark:text-white">{item.name}</div>
              <div className="text-xs text-slate-500">
                {item.category} · {item.season}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
              className="text-xs text-slate-400 hover:text-rose-500"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
