"use client";

import React, { useEffect, useState } from "react";

interface FamilyItem {
  id: string;
  title: string;
  assignee: string;
  category: "Schedule" | "Chore" | "Shopping" | "Note";
  done: boolean;
}

const STORAGE_KEY = "lycium_family_organizer_v1";

export function FamilyOrganizerUtility() {
  const [items, setItems] = useState<FamilyItem[]>([
    { id: "1", title: "Grocery run", assignee: "Alex", category: "Shopping", done: false },
    { id: "2", title: "Soccer practice 4 PM", assignee: "Sam", category: "Schedule", done: false },
  ]);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [category, setCategory] = useState<FamilyItem["category"]>("Schedule");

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
    if (!title.trim()) return;
    setItems((prev) => [
      { id: crypto.randomUUID(), title: title.trim(), assignee: assignee.trim() || "Anyone", category, done: false },
      ...prev,
    ]);
    setTitle("");
    setAssignee("");
  };

  return (
    <div className="space-y-6">
      <form onSubmit={addItem} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Event, chore, or item..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Assignee (optional)"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as FamilyItem["category"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="Schedule">Schedule</option>
          <option value="Chore">Chore</option>
          <option value="Shopping">Shopping</option>
          <option value="Note">Note</option>
        </select>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add
        </button>
      </form>

      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}
              />
              <span className={item.done ? "line-through text-slate-400" : "font-medium text-slate-900 dark:text-white"}>
                {item.title}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.category}
              </span>
              <span className="text-xs text-slate-500">· {item.assignee}</span>
            </label>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
              className="text-xs text-slate-400 hover:text-rose-500"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
