"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";
import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Download, MapPin, Pencil, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./travelPlannerRefinements.css";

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
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("Day 1");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState("");
  const [removed, setRemoved] = useState<{ item: ItineraryItem; index: number } | null>(null);
  const [hydrated, setHydrated] = useState(false);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ tripName, items }));
    } catch {
      // ignore
    }
  }, [tripName, items, hydrated]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const details = { day: day.trim() || "Day 1", title: title.trim(), location: location.trim(), notes: notes.trim() };
    setItems((prev) => editingId
      ? prev.map((item) => item.id === editingId ? { ...item, ...details } : item)
      : [...prev, { id: crypto.randomUUID(), ...details }]);
    setEditingId(null);
    setTitle("");
    setLocation("");
    setNotes("");
  };

  const editItem = (item: ItineraryItem) => {
    setEditingId(item.id);
    setDay(item.day);
    setTitle(item.title);
    setLocation(item.location);
    setNotes(item.notes);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle(""); setLocation(""); setNotes("");
  };

  const moveItem = (id: string, direction: number) => setItems((previous) => {
    const index = previous.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= previous.length) return previous;
    const next = [...previous];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

  const exportItinerary = () => {
    const lines = [`# ${tripName.trim() || "Trip itinerary"}`, "", ...items.flatMap((item) => [
      `## ${item.day} — ${item.title}`,
      ...(item.location ? [`- **Location:** ${item.location}`] : []),
      ...(item.notes ? [`- **Notes:** ${item.notes}`] : []),
      "",
    ])];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(tripName.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 100) || "trip-itinerary")}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setExportStatus(`Exported ${items.length} itinerary stop${items.length === 1 ? "" : "s"}.`);
  };

  const visibleItems = items.filter(item => matchesUtilitySearch(query, item.title, item.day, item.location, item.notes));
  return (
    <div className="utility-chemistry travel-planner" inert={!hydrated}>
        <div className="travel-trip-header">
          <label className="utility-chem-field"><span>Trip name</span>
          <input
            type="text"
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            aria-label="Trip name"
          />
          </label>
          <button type="button" className="utility-secondary-btn" onClick={exportItinerary} disabled={!items.length}><Download size={14} /> Export itinerary</button>
        </div>

        <form onSubmit={addItem} className="travel-stop-form">
          <input
            type="text"
            aria-label="Day or date"
            placeholder="Day (e.g. Day 2)"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          <input
            type="text"
            aria-label="Activity title"
            placeholder="Activity / Flight / Hotel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="text"
            aria-label="Location"
            placeholder="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <button
            type="submit"
            className="utility-primary-button"
            disabled={!title.trim()}
          >
            {editingId ? "Save Stop" : "Add Stop"}
          </button>
          <input
            type="text"
            aria-label="Notes or confirmation number"
            placeholder="Notes / Confirmation # (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          {editingId && <button type="button" className="utility-secondary-btn" onClick={cancelEdit}>Cancel edit</button>}
        </form>

        <section className="travel-itinerary">
          <header><h3>Itinerary <span>{items.length} stop{items.length === 1 ? "" : "s"}</span></h3></header>
          {!!items.length && <UtilityListSearch value={query} onChange={setQuery} count={visibleItems.length} label="Search itinerary"/>}
          {!!items.length && !visibleItems.length && <p role="status">No stops match the search.</p>}
          {items.length === 0 && <p className="travel-empty">Add a stop to start your itinerary.</p>}
          {removed && <button type="button" className="utility-chip" onClick={() => { setItems(current => { const next = [...current]; next.splice(Math.min(removed.index, next.length), 0, removed.item); return next; }); setRemoved(null); }}>Undo removal of {removed.item.title}</button>}
          {visibleItems.map(item => { const index = items.findIndex(stop => stop.id === item.id); return (
            <article key={item.id} className="travel-stop">
              <span className="travel-day">{item.day}</span>
              <div className="travel-stop-details"><strong>{item.title}</strong>
                {item.location && <span><MapPin size={13} /> {item.location}</span>}
                {item.notes && <p>{item.notes}</p>}
              </div>
              <div className="travel-stop-actions">
                <button type="button" className="travel-remove" aria-label={`Edit ${item.title}`} onClick={() => editItem(item)}><Pencil size={14} /></button>
                <button type="button" className="travel-remove" aria-label={`Move ${item.title} up`} disabled={index === 0} onClick={() => moveItem(item.id, -1)}><ArrowUp size={14} /></button>
                <button type="button" className="travel-remove" aria-label={`Move ${item.title} down`} disabled={index === items.length - 1} onClick={() => moveItem(item.id, 1)}><ArrowDown size={14} /></button>
              <button
                type="button"
                onClick={() => { if (editingId === item.id) cancelEdit(); setRemoved({ item, index }); setItems((prev) => prev.filter((i) => i.id !== item.id)); }}
                className="travel-remove"
                aria-label={`Remove ${item.title}`}
              >
                <Trash2 size={14} />
              </button></div>
            </article>
          ); })}
        </section>
        {exportStatus && <p role="status">{exportStatus}</p>}
      </div>
  );
}
