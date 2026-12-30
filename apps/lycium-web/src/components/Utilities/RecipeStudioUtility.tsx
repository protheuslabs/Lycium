"use client";

import React, { useEffect, useState } from "react";
import { downloadText } from "../Flashcards/flashcardImport";
import { restoreBusinessRecord } from "./dec30BusinessModel";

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
  const [deleted, setDeleted] = useState<{ item: Recipe; index: number } | null>(null);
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
    <div className="utility-chemistry">
      <form onSubmit={addRecipe} className="utility-chemistry">
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Recipe name</span><input
            type="text"
            aria-label="Recipe name" placeholder="Recipe name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          /></label>
          <label className="utility-chem-field"><span>Servings</span><input
            type="number"
            min={1}
            max={50}
            value={servings}
            onChange={(e) => setServings(e.target.value)}
            aria-label="Servings" placeholder="Servings"
          /></label>
        </div>
        <label className="utility-chem-field"><span>Ingredients</span><textarea
          rows={3}
          aria-label="Ingredients" placeholder="Ingredients (one per line)..."
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
        /></label>
        <label className="utility-chem-field"><span>Instructions</span><textarea
          rows={3}
          aria-label="Instructions" placeholder="Instructions..."
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
        /></label>
        <div className="utility-row-actions"><button type="submit" disabled={!ready || !name.trim()} className="utility-primary-button">
          {editing ? "Save changes" : "Save Recipe"}
        </button>
        {editing && <button type="button" className="utility-chip" onClick={() => { setEditing(null); setName(""); setServings("2"); setIngredients(""); setSteps(""); }}>Cancel edit</button>}
        </div>
      </form>
      <label className="utility-chem-field"><span>Search recipes and ingredients</span><input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <p role="status">{visible.length} of {recipes.length} recipes</p>
      {deleted && <button type="button" className="utility-chip" onClick={() => { setRecipes(current => restoreBusinessRecord(current, deleted)); setDeleted(null); }}>Undo removed recipe</button>}
      {visible.length === 0 && <p>No matching recipes.</p>}

      <div className="utility-list-card">
        {visible.map((r) => (
          <div key={r.id} style={{padding:".8rem",borderBottom:"1px solid var(--lycium-color-border)",overflowWrap:"anywhere"}}>
            <div className="utility-row-actions">
              <h3 style={{flex:1,fontSize:"1rem",margin:0}}>{r.name}</h3>
              <div className="utility-row-actions">
                <button type="button" className="utility-chip" disabled={!ready} aria-label={`Edit ${r.name}`} onClick={() => { setEditing(r.id); setName(r.name); setServings(String(r.servings)); setIngredients(r.ingredients); setSteps(r.steps); }}>Edit</button>
                <span className="text-xs text-slate-500">{r.servings} servings</span>
                <button type="button" className="utility-chip" disabled={!r.ingredients.trim()} aria-label={`Download ingredients for ${r.name}`} onClick={() => downloadText(`${r.name} · ${r.servings} servings\n\n${r.ingredients}`, "recipe-ingredients.txt", "text/plain;charset=utf-8")}>Shopping list</button>
                <button
                  type="button"
                  aria-label={`Remove ${r.name}`} disabled={!ready} onClick={() => { setDeleted({ item: r, index: recipes.findIndex(recipe => recipe.id === r.id) }); setRecipes((prev) => prev.filter((x) => x.id !== r.id)); if (editing === r.id) { setEditing(null); setName(""); setIngredients(""); setSteps(""); } }}
                  className="utility-chip"
                >
                  Remove
                </button>
              </div>
            </div>
            {r.ingredients && (
              <pre style={{whiteSpace:"pre-wrap",fontFamily:"inherit",padding:".65rem",background:"var(--lycium-color-surface)",borderRadius:8,overflowWrap:"anywhere"}}>
                {r.ingredients}
              </pre>
            )}
            {r.steps && <p style={{whiteSpace:"pre-wrap",fontSize:".85rem",lineHeight:1.5}}>{r.steps}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
