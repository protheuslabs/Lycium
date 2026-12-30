"use client";

import React, { useEffect, useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import { editEventTask, renameGuest, type EventTask, type Guest } from "./plannerEdits";
import { captureRemoval, eventPlanFilename, restoreRemoval, type RemovedRow } from "./localListUndo";
import "./studentUtilities.css";
import "./eventPlannerRefinements.css";
import "./plannerEditing.css";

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
  const [removed, setRemoved] = useState<{ kind: "task"; row: RemovedRow<EventTask> } | { kind: "guest"; row: RemovedRow<Guest> } | null>(null);
  const [newTask, setNewTask] = useState("");
  const [newGuest, setNewGuest] = useState("");
  const [rsvpFilter, setRsvpFilter] = useState<Guest["rsvp"] | "All">("All");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<{ kind: "task" | "guest"; id: string; value: string } | null>(null);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ eventName, eventDate, tasks, guests }));
    } catch {
      // ignore
    }
  }, [eventName, eventDate, tasks, guests, hydrated]);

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
  const maybeCount = guests.filter((g) => g.rsvp === "Maybe").length;
  const exportEvent = () => {
    const lines = [
      `# ${eventName.trim() || "Event plan"}`,
      ...(eventDate ? [`**Date:** ${eventDate}`, ""] : [""]),
      "## Checklist",
      ...(tasks.length ? tasks.map((task) => `- [${task.done ? "x" : " "}] ${task.title}`) : ["- No tasks yet"]),
      "",
      "## Guests",
      ...(guests.length ? guests.map((guest) => `- ${guest.name} — ${guest.rsvp}`) : ["- No guests yet"]),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = eventPlanFilename(eventName);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry event-planner" inert={!hydrated} aria-busy={!hydrated}>
      <div className="event-settings">
        <label className="utility-chem-field"><span>Event name</span>
          <input
            type="text"
            aria-label="Event name"
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
          />
        </label>
        <label className="utility-chem-field"><span>Date</span>
          <input
            type="date"
            aria-label="Event date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
          />
        </label>
        <button type="button" className="utility-chip event-export" onClick={exportEvent}><Download size={14} /> Export event plan</button>
      </div>

      <div className="event-snapshot"><span>{tasks.filter((task) => task.done).length}/{tasks.length} tasks complete</span><span>{goingCount} going · {maybeCount} maybe · {guests.length} total</span></div>

      {removed && <button type="button" className="utility-chip" onClick={() => { if (removed.kind === "task") setTasks(current => restoreRemoval(current, removed.row)); else setGuests(current => restoreRemoval(current, removed.row)); setRemoved(null); }}>Undo removal of {removed.kind === "task" ? removed.row.item.title : removed.row.item.name}</button>}
      <div className="event-panels">
        <section className="event-panel">
          <header><h3>Checklist</h3><span>{tasks.filter((task) => task.done).length} of {tasks.length} done</span></header>
          <form onSubmit={addTask} className="event-inline-form">
            <input
              type="text"
              aria-label="New event task"
              placeholder="Add task..."
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button type="submit" className="utility-primary-button" disabled={!newTask.trim()}>
              Add
            </button>
          </form>
          <ul className="event-list">
            {tasks.map((t) => (
              <li key={t.id} className="event-list-row">
                <label>
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  />
                  <span className={t.done ? "is-done" : ""}>{t.title}</span>
                </label>
                <div className="planner-row-actions"><button type="button" className="event-remove" aria-label={`Edit task ${t.title}`} onClick={() => setEditing({ kind: "task", id: t.id, value: t.title })}><Pencil size={14}/></button><button
                  type="button"
                  aria-label={`Remove task ${t.title}`}
                  onClick={() => { setRemoved({ kind: "task", row: captureRemoval(tasks, t) }); setTasks(prev => prev.filter(x => x.id !== t.id)); if (editing?.kind === "task" && editing.id === t.id) setEditing(null); }}
                  className="event-remove"
                >
                  <Trash2 size={14} />
                </button></div>
                {editing?.kind === "task" && editing.id === t.id && <form className="planner-inline-edit" onSubmit={event => {
                  event.preventDefault(); if (!editing.value.trim()) return;
                  setTasks(current => editEventTask(current, t.id, editing.value)); setEditing(null);
                }}><label>Task title<input value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} required maxLength={150}/></label>
                  <button type="submit">Save task</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>}
              </li>
            ))}
          </ul>
        </section>

        <section className="event-panel">
          <header><h3>Guests</h3><span>{goingCount} going · {maybeCount} maybe / {guests.length} total</span></header>
          <form onSubmit={addGuest} className="event-inline-form">
            <input
              type="text"
              aria-label="New guest name"
              placeholder="Guest name..."
              value={newGuest}
              onChange={(e) => setNewGuest(e.target.value)}
            />
            <button type="submit" className="utility-primary-button" disabled={!newGuest.trim()}>
              Add
            </button>
          </form>
          <label className="utility-chem-field"><span>Filter by RSVP</span><select value={rsvpFilter} onChange={event => setRsvpFilter(event.target.value as typeof rsvpFilter)}>{(["All", "Invited", "Going", "Maybe", "Declined"] as const).map(value => <option key={value}>{value}</option>)}</select></label>
          <ul className="event-list">
            {guests.filter(g => rsvpFilter === "All" || g.rsvp === rsvpFilter).map((g) => (
              <li key={g.id} className="event-list-row">
                <span>{g.name}</span>
                <div>
                  <select
                    aria-label={`${g.name} RSVP status`}
                    value={g.rsvp}
                    onChange={(e) =>
                      setGuests((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, rsvp: e.target.value as Guest["rsvp"] } : x))
                      )
                    }
                    className="event-rsvp-select"
                  >
                    <option value="Invited">Invited</option>
                    <option value="Going">Going</option>
                    <option value="Maybe">Maybe</option>
                    <option value="Declined">Declined</option>
                  </select>
                  <button type="button" className="event-remove" aria-label={`Edit guest ${g.name}`} onClick={() => setEditing({ kind: "guest", id: g.id, value: g.name })}><Pencil size={14}/></button>
                  <button
                    type="button"
                    aria-label={`Remove guest ${g.name}`}
                    onClick={() => { setRemoved({ kind: "guest", row: captureRemoval(guests, g) }); setGuests(prev => prev.filter(x => x.id !== g.id)); if (editing?.kind === "guest" && editing.id === g.id) setEditing(null); }}
                    className="event-remove"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {editing?.kind === "guest" && editing.id === g.id && <form className="planner-inline-edit" onSubmit={event => {
                  event.preventDefault(); if (!editing.value.trim()) return;
                  setGuests(current => renameGuest(current, g.id, editing.value)); setEditing(null);
                }}><label>Guest name<input value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} required maxLength={100}/></label>
                  <button type="submit">Save guest</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
