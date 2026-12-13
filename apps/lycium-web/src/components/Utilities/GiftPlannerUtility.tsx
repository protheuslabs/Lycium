"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type GiftItem = { id: string; recipient: string; idea: string; budget: number; bought: boolean };
const STORAGE_KEY = "lycium-gift-planner-v1";

export function GiftPlannerUtility() {
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [recipient, setRecipient] = useState("");
  const [idea, setIdea] = useState("");
  const [budget, setBudget] = useState("25");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setGifts(JSON.parse(raw) as GiftItem[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(gifts)); } catch { /* Optional */ }
  }, [gifts]);

  const totalBudget = gifts.reduce((s, g) => s + g.budget, 0);

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!recipient.trim() || !idea.trim()) return;
          setGifts((curr) => [{ id: `gf-${Date.now()}`, recipient: recipient.trim(), idea: idea.trim(), budget: Math.max(0, Number(budget) || 0), bought: false }, ...curr]);
          setRecipient("");
          setIdea("");
        }}
        className="utility-subgrid"
      >
        <input aria-label="Recipient" placeholder="Recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        <input aria-label="Gift idea" placeholder="Gift idea" value={idea} onChange={(e) => setIdea(e.target.value)} />
        <input type="number" min={0} aria-label="Budget" value={budget} onChange={(e) => setBudget(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-data-results">
        <div><span>Total planned budget</span><strong>${totalBudget.toFixed(2)}</strong></div>
      </div>

      {gifts.length > 0 && (
        <div className="utility-list-card">
          {gifts.map((g) => (
            <div key={g.id} className="utility-list-row">
              <button type="button" className="utility-chip" aria-label={`Toggle ${g.idea}`} onClick={() => setGifts((curr) => curr.map((i) => (i.id === g.id ? { ...i, bought: !i.bought } : i)))}>
                <Check size={12} />
              </button>
              <span style={{ flex: 1, textDecoration: g.bought ? "line-through" : undefined, opacity: g.bought ? 0.6 : 1 }}>
                <strong>{g.recipient}:</strong> {g.idea}
              </span>
              <small>${g.budget.toFixed(2)}</small>
              <button type="button" className="utility-chip" aria-label={`Remove ${g.idea}`} onClick={() => setGifts((curr) => curr.filter((i) => i.id !== g.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
