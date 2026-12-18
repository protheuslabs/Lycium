"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./relationshipManagerRefinements.css";
import "./plannerEditing.css";

interface Contact {
  id: string;
  name: string;
  relation: string;
  lastContact: string;
  notes: string;
}

const STORAGE_KEY = "lycium_relationship_manager_v1";

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function RelationshipManagerUtility() {
  const [listQuery, setListQuery] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([
    { id: "1", name: "Jordan", relation: "Friend", lastContact: todayIso(), notes: "Catch up over coffee" },
  ]);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("Friend");
  const [notes, setNotes] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // ignore
    }
  }, [contacts, hydrated]);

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

  const exportContacts = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Name", "Relationship", "Last check-in", "Notes"], ...contacts.map((contact) => [contact.name, contact.relation, contact.lastContact, contact.notes])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-contacts.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry relationship-manager" inert={!hydrated}>
      <div className="utility-row-actions"><UtilityCopyButton label="Copy contact list" text={contacts.map(c => `${c.name} · ${c.relation} · Last check-in: ${c.lastContact || "Not recorded"}`).join("\n")}/></div>
      <form onSubmit={addContact} className="relationship-form">
        <input
          type="text"
          disabled={!hydrated} aria-label="Contact name"
          placeholder="Name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          type="text"
          aria-label="Relationship"
          placeholder="Relation (Friend, Mentor, Family)"
          value={relation}
          onChange={(e) => setRelation(e.target.value)}
        />
        <input
          type="text"
          aria-label="Contact notes"
          placeholder="Notes / topics..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button type="submit" className="utility-primary-button" disabled={!name.trim()}>
          Add
        </button>
      </form>

      <section className="relationship-ledger">
        <header><div><h3>Contacts</h3><span>{contacts.length} saved</span></div><button type="button" className="utility-chip" onClick={exportContacts} disabled={!contacts.length}><Download size={14} /> Export CSV</button></header>
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={contacts.filter(item => matchesUtilitySearch(listQuery, item.name, item.relation, item.notes)).length} label="Contacts search"/>
          {contacts.filter(item => matchesUtilitySearch(listQuery, item.name, item.relation, item.notes)).map((c) => (
          <article key={c.id} className="relationship-card">
            <div className="relationship-info">
              <div><strong>{c.name}</strong><span>{c.relation}</span></div>
              <p>
                Last check-in: {c.lastContact}{c.notes ? ` · ${c.notes}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => markContactedToday(c.id)}
                className="utility-chip"
              >
                Checked In Today
              </button>
              <button type="button" className="utility-chip" aria-label={`Edit ${c.name}`} onClick={() => setEditing({ ...c })}><Pencil size={13}/></button>
              <button
                type="button"
                onClick={() => setContacts((prev) => prev.filter((x) => x.id !== c.id))}
                className="relationship-remove"
                aria-label={`Remove ${c.name}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {editing?.id === c.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault(); if (!editing.name.trim()) return;
              setContacts(current => current.map(contact => contact.id === editing.id ? { ...editing, name: editing.name.trim(), relation: editing.relation.trim() || "Contact" } : contact)); setEditing(null);
            }}><label>Name<input required value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
              <label>Relationship<input value={editing.relation} onChange={event => setEditing({ ...editing, relation: event.target.value })}/></label>
              <label>Notes<input value={editing.notes} onChange={event => setEditing({ ...editing, notes: event.target.value })}/></label>
              <button type="submit">Save contact</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </article>
        ))}
      </section>
    </div>
  );
}
