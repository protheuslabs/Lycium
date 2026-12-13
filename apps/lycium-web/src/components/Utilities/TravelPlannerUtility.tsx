"use client";

import React, { useEffect, useState } from "react";

interface ItineraryItem {
  id: string;
  day: string;
  title: string;
  location: string;
  notes: string;
}

const STORAGE_KEY = "lycium_travel_planner_v1";

export function TravelPlannerUtility() {
  const [tripName, setTripName] = useState("Spring Break Trip");
  const [items, setItems] = useState<ItineraryItem[]>([
    { id: "1", day: "Day 1", title: "Flight & Hotel Check-in", location: "Airport / Downtown", notes: "Confirmation #AB123" },
  ]);
  const [day, setDay] = useState("Day 1");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.tripName === "string") setTripName(parsed.tripName);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ tripName, items }));
    } catch {
      // ignore
    }
  }, [tripName, items]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), day: day.trim() || "Day 1", title: title.trim(), location: location.trim(), notes: notes.trim() },
    ]);
    setTitle("");
    setLocation("");
    setNotes("");
  };

  return (
    <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <label className="mb-1 block text-xs font-medium text-slate-500">Trip Name</label>
          <input
            type="text"
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-base font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <form onSubmit={addItem} className="grid gap-2 sm:grid-cols-5">
          <input
            type="text"
            placeholder="Day (e.g. Day 2)"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Activity / Flight / Hotel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add Stop
          </button>
          <input
            type="text"
            placeholder="Notes / Confirmation # (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="sm:col-span-5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </form>

        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                    {item.day}
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">{item.title}</span>
                </div>
                {(item.location || item.notes) && (
                  <p className="mt-1 text-xs text-slate-500">
                    {item.location}{item.location && item.notes ? " · " : ""}{item.notes}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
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
