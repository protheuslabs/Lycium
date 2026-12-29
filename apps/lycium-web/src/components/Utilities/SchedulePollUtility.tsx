"use client";

import React, { useEffect, useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./schedulePollRefinements.css";
import "./plannerEditing.css";

interface TimeSlot {
  id: string;
  label: string;
  voters: string[];
}

const STORAGE_KEY = "lycium_schedule_poll_v1";
const normalizedLabel = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
export const uniquePollVoters = (voters: string[]) => [...new Map(voters.map(voter => [normalizedLabel(voter), voter.trim()])).values()];

export function SchedulePollUtility() {
  const [title, setTitle] = useState("Group Study Session");
  const [slots, setSlots] = useState<TimeSlot[]>([
    { id: "1", label: "Tue 3:00 PM", voters: ["Alex", "Sam"] },
    { id: "2", label: "Wed 5:00 PM", voters: ["Alex"] },
  ]);
  const [newSlot, setNewSlot] = useState("");
  const [voterName, setVoterName] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<TimeSlot | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.title === "string") setTitle(p.title);
        if (Array.isArray(p.slots)) setSlots(p.slots.filter((slot: TimeSlot) => slot && typeof slot.id === "string" && typeof slot.label === "string" && Array.isArray(slot.voters) && slot.voters.every(voter => typeof voter === "string")).map((slot: TimeSlot) => ({ ...slot, voters: uniquePollVoters(slot.voters) })));
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, slots }));
    } catch {
      // ignore
    }
  }, [title, slots, hydrated]);

  const duplicateSlot = (value: string, except?: string) => slots.some(slot => slot.id !== except && normalizedLabel(slot.label) === normalizedLabel(value));
  const participantCount = new Set(slots.flatMap(slot => slot.voters.map(voter => normalizedLabel(voter)))).size;
  const addSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlot.trim() || duplicateSlot(newSlot)) return;
    setSlots((prev) => [...prev, { id: crypto.randomUUID(), label: newSlot.trim(), voters: [] }]);
    setNewSlot("");
  };

  const toggleVote = (slotId: string) => {
    const name = voterName.trim() || "Me";
    const normalizedName = normalizedLabel(name);
    setSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        const exists = s.voters.some((voter) => normalizedLabel(voter) === normalizedName);
        return { ...s, voters: exists ? s.voters.filter((voter) => normalizedLabel(voter) !== normalizedName) : [...s.voters, name] };
      })
    );
  };

  const maxVotes = Math.max(0, ...slots.map((s) => s.voters.length));
  const exportPoll = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Poll", "Time option", "Vote count", "Voters"], ...slots.map((slot) => [title, slot.label, String(slot.voters.length), slot.voters.join("; ")])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-schedule-poll.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry schedule-poll" inert={!hydrated}>
      <div className="poll-settings">
        <label className="utility-chem-field"><span>Poll title</span>
          <input
            type="text"
            disabled={!hydrated} aria-label="Poll title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="utility-chem-field"><span>Your name for voting</span>
          <input
            type="text"
            aria-label="Your name for voting"
            placeholder="e.g. Jordan"
            value={voterName}
            onChange={(e) => setVoterName(e.target.value)}
          />
        </label>
      </div>

      <form onSubmit={addSlot} className="poll-add-slot">
        <input
          type="text"
          aria-label="Candidate time slot"
          placeholder="Add candidate time slot (e.g. Thu 2:00 PM)"
          value={newSlot}
          onChange={(e) => setNewSlot(e.target.value)}
        />
        <button type="submit" className="utility-primary-button" disabled={!newSlot.trim() || duplicateSlot(newSlot)}>
          Add Slot
        </button>
      </form>
      {newSlot.trim() && duplicateSlot(newSlot) && <p role="status">This candidate time already exists.</p>}

      <section className="poll-options">
        <header><div><h3>Candidate times</h3><span>{slots.length} option{slots.length === 1 ? "" : "s"} · {participantCount} participant{participantCount === 1 ? "" : "s"}</span></div><button type="button" className="utility-chip" onClick={exportPoll} disabled={!slots.length}><Download size={14} /> Export votes</button></header>
        {slots.map((s) => {
          const isBest = maxVotes > 0 && s.voters.length === maxVotes;
          return (
            <article key={s.id} className={`poll-option${isBest ? " is-best" : ""}`}>
              <div className="poll-option-main"><div><strong>{s.label}</strong>{isBest && <span className="poll-best-badge">Best match</span>}</div><span>{s.voters.length} vote{s.voters.length === 1 ? "" : "s"}{s.voters.length ? ` · ${s.voters.join(", ")}` : ""}</span><div className="poll-vote-track" aria-hidden="true"><span style={{ width: `${maxVotes ? (s.voters.length / maxVotes) * 100 : 0}%` }} /></div></div>
              <div className="poll-option-actions"><button type="button" className="poll-remove" aria-label={`Edit ${s.label}`} onClick={() => setEditing({ ...s })}><Pencil size={13}/></button>
                <button
                  type="button"
                  onClick={() => toggleVote(s.id)}
                  className="utility-chip"
                  aria-pressed={s.voters.some((voter) => normalizedLabel(voter) === normalizedLabel(voterName.trim() || "Me"))}
                >
                  {s.voters.some((voter) => normalizedLabel(voter) === normalizedLabel(voterName.trim() || "Me")) ? "Remove vote" : "Vote"}
                </button>
                <button
                  type="button"
                  onClick={() => { setSlots((prev) => prev.filter((x) => x.id !== s.id)); if (editing?.id === s.id) setEditing(null); }}
                  className="poll-remove"
                  aria-label={`Remove ${s.label}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {editing?.id === s.id && <form className="planner-inline-edit" onSubmit={event => {
                event.preventDefault(); if (!editing.label.trim() || duplicateSlot(editing.label, editing.id)) return;
                setSlots(current => current.map(slot => slot.id === editing.id ? { ...slot, label: editing.label.trim() } : slot)); setEditing(null);
              }}><label>Time option<input required value={editing.label} onChange={event => setEditing({ ...editing, label: event.target.value })}/></label>
                <button type="submit" disabled={!editing.label.trim() || duplicateSlot(editing.label, editing.id)}>Save time</button>{duplicateSlot(editing.label, editing.id) && <span role="status">This candidate time already exists.</span>}<button type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>}
            </article>
          );
        })}
      </section>
    </div>
  );
}
