"use client";

import React, { useEffect, useState } from "react";

interface Recipe {
  id: string;
  name: string;
  servings: number;
  ingredients: string;
  steps: string;
}

const STORAGE_KEY = "lycium_recipe_studio_v1";

export function RecipeStudioUtility() {
  const [recipes, setRecipes] = useState<Recipe[]>([
    {
      id: "1",
      name: "Quick Garlic Pasta",
      servings: 2,
      ingredients: "200g spaghetti\n3 cloves garlic\n2 tbsp olive oil\nSalt & parmesan",
      steps: "1. Boil pasta until al dente.\n2. Sauté sliced garlic in olive oil.\n3. Toss pasta with garlic oil and parmesan.",
    },
  ]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [servings, setServings] = useState("2");
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecipes(parsed);
      }
    } catch {
      // ignore
    } finally { setReady(true); }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
    } catch {
      // ignore
    }
  }, [recipes, ready]);

  const addRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Number(servings);
    if (!ready || !name.trim() || !Number.isInteger(count) || count < 1 || count > 50) return;
    const details = { name: name.trim(), servings: count, ingredients: ingredients.trim(), steps: steps.trim() };
    setRecipes(prev => editing ? prev.map(recipe => recipe.id === editing ? { ...recipe, ...details } : recipe) : [{ id: crypto.randomUUID(), ...details }, ...prev]);
    setEditing(null);
    setName("");
    setIngredients("");
    setSteps("");
  };

  const visible = recipes.filter(recipe => [recipe.name, recipe.ingredients].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <div className="space-y-6">
      <form onSubmit={addRecipe} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            aria-label="Recipe name" placeholder="Recipe name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="number"
            min={1}
            max={50}
            value={servings}
            onChange={(e) => setServings(e.target.value)}
            className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            aria-label="Servings" placeholder="Servings"
          />
        </div>
        <textarea
          rows={3}
          aria-label="Ingredients" placeholder="Ingredients (one per line)..."
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <textarea
          rows={3}
          aria-label="Instructions" placeholder="Instructions..."
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="submit" disabled={!ready || !name.trim()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {editing ? "Save changes" : "Save Recipe"}
        </button>
        {editing && <button type="button" onClick={() => { setEditing(null); setName(""); setServings("2"); setIngredients(""); setSteps(""); }}>Cancel edit</button>}
      </form>
      <label className="utility-chem-field"><span>Search recipes and ingredients</span><input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <p role="status">{visible.length} of {recipes.length} recipes</p>
      {visible.length === 0 && <p>No matching recipes.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white">{r.name}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={!ready} aria-label={`Edit ${r.name}`} onClick={() => { setEditing(r.id); setName(r.name); setServings(String(r.servings)); setIngredients(r.ingredients); setSteps(r.steps); }}>Edit</button>
                <span className="text-xs text-slate-500">{r.servings} servings</span>
                <button
                  type="button"
                  aria-label={`Remove ${r.name}`} disabled={!ready} onClick={() => { setRecipes((prev) => prev.filter((x) => x.id !== r.id)); if (editing === r.id) { setEditing(null); setName(""); setIngredients(""); setSteps(""); } }}
                  className="text-xs text-slate-400 hover:text-rose-500"
                >
                  Remove
                </button>
              </div>
            </div>
            {r.ingredients && (
              <pre className="mb-2 whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {r.ingredients}
              </pre>
            )}
            {r.steps && <p className="whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-400">{r.steps}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
