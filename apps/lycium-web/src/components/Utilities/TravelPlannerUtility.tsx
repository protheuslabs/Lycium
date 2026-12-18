"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import React, { useEffect, useState } from "react";
import { Download, MapPin, Trash2 } from "lucide-react";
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
  const [day, setDay] = useState("Day 1");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [exportStatus, setExportStatus] = useState("");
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
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), day: day.trim() || "Day 1", title: title.trim(), location: location.trim(), notes: notes.trim() },
    ]);
    setTitle("");
    setLocation("");
    setNotes("");
  };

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
    link.download = `${(tripName.trim() || "trip-itinerary").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setExportStatus(`Exported ${items.length} itinerary stop${items.length === 1 ? "" : "s"}.`);
  };

  return (
    <div className="utility-chemistry travel-planner">
      <UtilitySnapshot title="Itinerary by day" lines={[...items].sort((a, b) => a.day.localeCompare(b.day, undefined, { numeric: true })).map(i => `${i.day} · ${i.title}${i.location ? ` · ${i.location}` : ""}`)}/>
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
            Add Stop
          </button>
          <input
            type="text"
            aria-label="Notes or confirmation number"
            placeholder="Notes / Confirmation # (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </form>

        <section className="travel-itinerary">
          <header><h3>Itinerary <span>{items.length} stop{items.length === 1 ? "" : "s"}</span></h3></header>
          {items.length === 0 && <p className="travel-empty">Add a stop to start your itinerary.</p>}
          {items.map((item) => (
            <article key={item.id} className="travel-stop">
              <span className="travel-day">{item.day}</span>
              <div className="travel-stop-details"><strong>{item.title}</strong>
                {item.location && <span><MapPin size={13} /> {item.location}</span>}
                {item.notes && <p>{item.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                className="travel-remove"
                aria-label={`Remove ${item.title}`}
              >
                <Trash2 size={14} />
              </button>
            </article>
          ))}
        </section>
        {exportStatus && <p role="status">{exportStatus}</p>}
      </div>
  );
}
