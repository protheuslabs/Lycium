"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { Check, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { editGift, type GiftItem } from "./plannerEdits";
import "./studentUtilities.css";
import "./giftPlannerRefinements.css";
import "./plannerEditing.css";

const STORAGE_KEY = "lycium-gift-planner-v1";

export function GiftPlannerUtility() {
  const [listQuery, setListQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [recipientFilter, setRecipientFilter] = useState("");
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<GiftItem | null>(null);
  const [editBudget, setEditBudget] = useState("");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setGifts(JSON.parse(raw) as GiftItem[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(gifts)); } catch { /* Optional */ }
  }, [gifts, hydrated]);

  const recipients = [...new Set(gifts.map(gift => gift.recipient))].sort((a,b) => a.localeCompare(b));
  const scoped = recipientFilter && recipients.includes(recipientFilter) ? gifts.filter(gift => gift.recipient === recipientFilter) : gifts;
  const visible = scoped.filter(item => matchesUtilitySearch(listQuery, item.recipient, item.idea) && (status === "All" || (status === "Purchased" ? item.bought : !item.bought)));
  const totalBudget = scoped.reduce((s, g) => s + g.budget, 0);
  const boughtBudget = scoped.filter((gift) => gift.bought).reduce((sum, gift) => sum + gift.budget, 0);
  const exportGifts = (entries: GiftItem[], filtered = false) => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Recipient", "Gift idea", "Budget", "Purchased"], ...entries.map((gift) => [gift.recipient, gift.idea, gift.budget.toFixed(2), gift.bought ? "Yes" : "No"])];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filtered ? "lycium-gift-plan-filtered.csv" : "lycium-gift-plan.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry" inert={!hydrated} aria-busy={!hydrated}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fields = new FormData(form);
          const recipient = String(fields.get("recipient") ?? "").trim();
          const idea = String(fields.get("idea") ?? "").trim();
          const budget = Number(fields.get("budget"));
          if (!recipient || !idea || !Number.isFinite(budget) || budget < 0) return;
          const gift = { id: crypto.randomUUID(), recipient, idea, budget, bought: false };
          setGifts(curr => [gift, ...curr]);
          form.reset();
        }}
        className="utility-subgrid"
      >
        <input disabled={!hydrated} name="recipient" aria-label="Recipient" placeholder="Recipient" required maxLength={100}/>
        <input disabled={!hydrated} name="idea" aria-label="Gift idea" placeholder="Gift idea" required maxLength={150}/>
        <input disabled={!hydrated} name="budget" type="number" min={0} step="0.01" aria-label="Budget" defaultValue="25" required/>
        <button disabled={!hydrated} type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Budget for</span><select aria-label="Gift recipient filter" value={recipients.includes(recipientFilter) ? recipientFilter : ""} onChange={e => setRecipientFilter(e.target.value)}><option value="">All recipients</option>{recipients.map(recipient => <option key={recipient}>{recipient}</option>)}</select></label>
        <label className="utility-chem-field"><span>Purchase status</span><select aria-label="Gift status filter" value={status} onChange={e => setStatus(e.target.value)}>{["All","To buy","Purchased"].map(option => <option key={option}>{option}</option>)}</select></label>
      </div>
      <section className="gift-budget-summary" aria-label={scoped === gifts ? "All recipients budget" : `${recipientFilter} budget`}><div><span>Planned budget</span><strong>${totalBudget.toFixed(2)}</strong></div><div><span>Purchased</span><strong>${boughtBudget.toFixed(2)}</strong></div><div><span>Still planned</span><strong>${(totalBudget - boughtBudget).toFixed(2)}</strong></div><button type="button" className="utility-chip" onClick={() => exportGifts(gifts)} disabled={!gifts.length}><Download size={14} /> Export CSV</button></section>

      {gifts.length > 0 && (
        <section className="gift-ledger">
          <h3>Gift ideas <span>{gifts.length}</span></h3>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={visible.length} label="Gift ideas search"/>
          <button type="button" className="utility-chip" disabled={!visible.length} onClick={() => exportGifts(visible, true)}><Download size={14}/> Export matching gifts</button>
          {!visible.length && <p>No matching gifts.</p>}
          {visible.map((g) => (
            <div key={g.id} className={`utility-list-row gift-row${g.bought ? " is-bought" : ""}`}>
              <button type="button" className="utility-chip" aria-label={`Mark ${g.idea} ${g.bought ? "not purchased" : "purchased"}`} aria-pressed={g.bought} onClick={() => setGifts((curr) => curr.map((i) => (i.id === g.id ? { ...i, bought: !i.bought } : i)))}>
                <Check size={12} />
              </button>
              <span style={{ flex: 1, textDecoration: g.bought ? "line-through" : undefined, opacity: g.bought ? 0.6 : 1 }}>
                <strong>{g.recipient}:</strong> {g.idea}
              </span>
              <small>${g.budget.toFixed(2)}</small>
              <button type="button" className="utility-chip" aria-label={`Edit ${g.idea}`} onClick={() => { setEditing({ ...g }); setEditBudget(String(g.budget)); }}><Pencil size={12}/></button>
              <button type="button" className="utility-chip" aria-label={`Remove ${g.idea}`} onClick={() => setGifts((curr) => curr.filter((i) => i.id !== g.id))}>
                <Trash2 size={12} />
              </button>
              {editing?.id === g.id && <form className="planner-inline-edit" onSubmit={event => {
                event.preventDefault();
                const next = editGift(gifts, g.id, { recipient: editing.recipient, idea: editing.idea, budget: Number(editBudget) });
                if (next !== gifts) { setGifts(next); setEditing(null); }
              }}>
                <label>Recipient<input value={editing.recipient} onChange={event => setEditing({ ...editing, recipient: event.target.value })} required maxLength={100}/></label>
                <label>Gift idea<input value={editing.idea} onChange={event => setEditing({ ...editing, idea: event.target.value })} required maxLength={150}/></label>
                <label>Budget<input type="number" min="0" step="0.01" value={editBudget} onChange={event => setEditBudget(event.target.value)} required/></label>
                <button type="submit">Save gift</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
