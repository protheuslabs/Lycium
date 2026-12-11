"use client";

import React, { useEffect, useState } from "react";

interface EventTask {
  id: string;
  title: string;
  done: boolean;
}

interface Guest {
  id: string;
  name: string;
  rsvp: "Invited" | "Going" | "Declined";
}

const STORAGE_KEY = "lycium_event_planner_v1";

export function EventPlannerUtility() {
  const [eventName, setEventName] = useState("Study Group Mixer");
  const [eventDate, setEventDate] = useState("");
  const [tasks, setTasks] = useState<EventTask[]>([
    { id: "1", title: "Book room or venue", done: false },
    { id: "2", title: "Send invitations", done: false },
  ]);
  const [guests, setGuests] = useState<Guest[]>([
    { id: "1", name: "Alex", rsvp: "Going" },
    { id: "2", name: "Sam", rsvp: "Invited" },
  ]);
  const [newTask, setNewTask] = useState("");
  const [newGuest, setNewGuest] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.eventName === "string") setEventName(p.eventName);
        if (typeof p.eventDate === "string") setEventDate(p.eventDate);
        if (Array.isArray(p.tasks)) setTasks(p.tasks);
        if (Array.isArray(p.guests)) setGuests(p.guests);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ eventName, eventDate, tasks, guests }));
    } catch {
      // ignore
    }
  }, [eventName, eventDate, tasks, guests]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), title: newTask.trim(), done: false }]);
    setNewTask("");
  };

  const addGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuest.trim()) return;
    setGuests((prev) => [...prev, { id: crypto.randomUUID(), name: newGuest.trim(), rsvp: "Invited" }]);
    setNewGuest("");
  };

  const goingCount = guests.filter((g) => g.rsvp === "Going").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Event Name</label>
          <input
            type="text"
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Date</label>
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Checklist</h3>
          <form onSubmit={addTask} className="flex gap-2">
            <input
              type="text"
              placeholder="Add task..."
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
              Add
            </button>
          </form>
          <ul className="space-y-1.5">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  />
                  <span className={t.done ? "line-through text-slate-400" : ""}>{t.title}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                  className="text-xs text-slate-400 hover:text-rose-500"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Guests</h3>
            <span className="text-xs text-slate-500">{goingCount} going / {guests.length} total</span>
          </div>
          <form onSubmit={addGuest} className="flex gap-2">
            <input
              type="text"
              placeholder="Guest name..."
              value={newGuest}
              onChange={(e) => setNewGuest(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
              Add
            </button>
          </form>
          <ul className="space-y-1.5">
            {guests.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{g.name}</span>
                <div className="flex items-center gap-2">
                  <select
                    value={g.rsvp}
                    onChange={(e) =>
                      setGuests((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, rsvp: e.target.value as Guest["rsvp"] } : x))
                      )
                    }
                    className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="Invited">Invited</option>
                    <option value="Going">Going</option>
                    <option value="Declined">Declined</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setGuests((prev) => prev.filter((x) => x.id !== g.id))}
                    className="text-xs text-slate-400 hover:text-rose-500"
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
