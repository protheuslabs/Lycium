"use client";

import { useEffect, useState } from "react";
import { Check, Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./giftPlannerRefinements.css";
import "./giftPlannerRefinements.css";

type GiftItem = { id: string; recipient: string; idea: string; budget: number; bought: boolean };
const STORAGE_KEY = "lycium-gift-planner-v1";

export function GiftPlannerUtility() {
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [recipient, setRecipient] = useState("");
  const [idea, setIdea] = useState("");
  const [budget, setBudget] = useState("25");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setGifts(JSON.parse(raw) as GiftItem[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(gifts)); } catch { /* Optional */ }
  }, [gifts, hydrated]);

  const totalBudget = gifts.reduce((s, g) => s + g.budget, 0);
  const boughtBudget = gifts.filter((gift) => gift.bought).reduce((sum, gift) => sum + gift.budget, 0);
  const exportGifts = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Recipient", "Gift idea", "Budget", "Purchased"], ...gifts.map((gift) => [gift.recipient, gift.idea, gift.budget.toFixed(2), gift.bought ? "Yes" : "No"])];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-gift-plan.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!recipient.trim() || !idea.trim()) return;
          setGifts((curr) => [{ id: crypto.randomUUID(), recipient: recipient.trim(), idea: idea.trim(), budget: Math.max(0, Number(budget) || 0), bought: false }, ...curr]);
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

      <section className="gift-budget-summary"><div><span>Planned budget</span><strong>${totalBudget.toFixed(2)}</strong></div><div><span>Purchased</span><strong>${boughtBudget.toFixed(2)}</strong></div><div><span>Still planned</span><strong>${(totalBudget - boughtBudget).toFixed(2)}</strong></div><button type="button" className="utility-chip" onClick={exportGifts} disabled={!gifts.length}><Download size={14} /> Export CSV</button></section>

      {gifts.length > 0 && (
        <section className="gift-ledger">
          <h3>Gift ideas <span>{gifts.length}</span></h3>
          {gifts.map((g) => (
            <div key={g.id} className={`utility-list-row gift-row${g.bought ? " is-bought" : ""}`}>
              <button type="button" className="utility-chip" aria-label={`Mark ${g.idea} ${g.bought ? "not purchased" : "purchased"}`} aria-pressed={g.bought} onClick={() => setGifts((curr) => curr.map((i) => (i.id === g.id ? { ...i, bought: !i.bought } : i)))}>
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
        </section>
      )}
    </div>
  );
}
