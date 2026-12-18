"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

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
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
    } catch {
      // ignore
    }
  }, [recipes]);

  const addRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setRecipes((prev) => [
      {
        id: crypto.randomUUID(),
        name: name.trim(),
        servings: Math.max(1, parseInt(servings, 10) || 1),
        ingredients: ingredients.trim(),
        steps: steps.trim(),
      },
      ...prev,
    ]);
    setName("");
    setIngredients("");
    setSteps("");
  };

  return (
    <div className="space-y-6">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy recipe collection" text={recipes.map(r => `# ${r.name} (serves ${r.servings})\nIngredients\n${r.ingredients}\nSteps\n${r.steps}`).join("\n\n")}/></div>
      <form onSubmit={addRecipe} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Recipe name..."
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
            placeholder="Servings"
          />
        </div>
        <textarea
          rows={3}
          placeholder="Ingredients (one per line)..."
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <textarea
          rows={3}
          placeholder="Instructions..."
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Save Recipe
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {recipes.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-white">{r.name}</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{r.servings} servings</span>
                <button
                  type="button"
                  onClick={() => setRecipes((prev) => prev.filter((x) => x.id !== r.id))}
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
