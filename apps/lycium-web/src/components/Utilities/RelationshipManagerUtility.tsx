"use client";

import React, { useEffect, useState } from "react";

interface Contact {
  id: string;
  name: string;
  relation: string;
  lastContact: string;
  notes: string;
}

const STORAGE_KEY = "lycium_relationship_manager_v1";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function RelationshipManagerUtility() {
  const [contacts, setContacts] = useState<Contact[]>([
    { id: "1", name: "Jordan", relation: "Friend", lastContact: todayIso(), notes: "Catch up over coffee" },
  ]);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("Friend");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setContacts(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // ignore
    }
  }, [contacts]);

  const addContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setContacts((prev) => [
      { id: crypto.randomUUID(), name: name.trim(), relation: relation.trim() || "Contact", lastContact: todayIso(), notes: notes.trim() },
      ...prev,
    ]);
    setName("");
    setNotes("");
  };

  const markContactedToday = (id: string) => {
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, lastContact: todayIso() } : c)));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={addContact} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Relation (Friend, Mentor, Family)"
          value={relation}
          onChange={(e) => setRelation(e.target.value)}
          className="w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Notes / topics..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add
        </button>
      </form>

      <div className="space-y-2">
        {contacts.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {c.relation}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Last check-in: {c.lastContact}{c.notes ? ` · ${c.notes}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => markContactedToday(c.id)}
                className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                Checked In Today
              </button>
              <button
                type="button"
                onClick={() => setContacts((prev) => prev.filter((x) => x.id !== c.id))}
                className="text-xs text-slate-400 hover:text-rose-500"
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
