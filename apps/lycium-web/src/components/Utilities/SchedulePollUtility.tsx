"use client";

import React, { useEffect, useState } from "react";

interface TimeSlot {
  id: string;
  label: string;
  voters: string[];
}

const STORAGE_KEY = "lycium_schedule_poll_v1";

export function SchedulePollUtility() {
  const [title, setTitle] = useState("Group Study Session");
  const [slots, setSlots] = useState<TimeSlot[]>([
    { id: "1", label: "Tue 3:00 PM", voters: ["Alex", "Sam"] },
    { id: "2", label: "Wed 5:00 PM", voters: ["Alex"] },
  ]);
  const [newSlot, setNewSlot] = useState("");
  const [voterName, setVoterName] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.title === "string") setTitle(p.title);
        if (Array.isArray(p.slots)) setSlots(p.slots);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, slots }));
    } catch {
      // ignore
    }
  }, [title, slots]);

  const addSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlot.trim()) return;
    setSlots((prev) => [...prev, { id: crypto.randomUUID(), label: newSlot.trim(), voters: [] }]);
    setNewSlot("");
  };

  const toggleVote = (slotId: string) => {
    const name = voterName.trim() || "Me";
    setSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        const exists = s.voters.includes(name);
        return { ...s, voters: exists ? s.voters.filter((v) => v !== name) : [...s.voters, name] };
      })
    );
  };

  const maxVotes = Math.max(0, ...slots.map((s) => s.voters.length));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Poll Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Your Name (for voting)</label>
          <input
            type="text"
            placeholder="e.g. Jordan"
            value={voterName}
            onChange={(e) => setVoterName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      <form onSubmit={addSlot} className="flex gap-2">
        <input
          type="text"
          placeholder="Add candidate time slot (e.g. Thu 2:00 PM)"
          value={newSlot}
          onChange={(e) => setNewSlot(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Slot
        </button>
      </form>

      <div className="space-y-2">
        {slots.map((s) => {
          const isBest = maxVotes > 0 && s.voters.length === maxVotes;
          return (
            <div
              key={s.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
                isBest
                  ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">{s.label}</span>
                  {isBest && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                      Best match
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {s.voters.length} vote(s){s.voters.length > 0 ? `: ${s.voters.join(", ")}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleVote(s.id)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Toggle Vote
                </button>
                <button
                  type="button"
                  onClick={() => setSlots((prev) => prev.filter((x) => x.id !== s.id))}
                  className="text-xs text-slate-400 hover:text-rose-500"
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
