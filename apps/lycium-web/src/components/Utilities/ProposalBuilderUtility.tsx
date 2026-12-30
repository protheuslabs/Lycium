"use client";

import { useState } from "react";
import { Copy, Download, Plus, Trash2 } from "lucide-react";
import { proposalScopeValid } from "./dec30BusinessModel";
import { proposalTotal, usdCents } from "./businessAmounts";
import "./studentUtilities.css";

type LineItem = { id: string; label: string; amount: string; quantity: string };
const money = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function ProposalBuilderUtility() {
  const [client, setClient] = useState("Acme Corp"), [title, setTitle] = useState("Website Redesign Proposal"), [summary, setSummary] = useState("Modernize the marketing site and improve conversion.");
  const [items, setItems] = useState<LineItem[]>([{ id: "1", label: "Discovery & Architecture", amount: "1500", quantity: "1" }, { id: "2", label: "UI Design & Development", amount: "3500", quantity: "1" }]);
  const [label, setLabel] = useState(""), [amount, setAmount] = useState("1000");
  const [status, setStatus] = useState("");
  const total = proposalTotal(items);
  const validScope = proposalScopeValid(title, client, items);
  const valid = !!label.trim() && usdCents(amount) !== null;
  const add = (event: React.FormEvent) => {
    event.preventDefault(); if (!valid) return;
    setItems(old => [...old, { id: crypto.randomUUID(), label: label.trim(), amount, quantity: "1" }]); setLabel("");
  };
  const markdown = `# ${title}\n**Prepared for:** ${client}\n\n## Summary\n${summary}\n\n## Investment\n${items.map(item => `- ${item.label}: ${item.quantity} × ${money(Number(item.amount))} = ${money(proposalTotal([item]) ?? 0)}`).join("\n")}\n\n**Total:** ${total === null ? "Invalid amounts" : money(total)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(markdown); setStatus("Markdown copied."); }
    catch { setStatus("Clipboard unavailable. Download the proposal instead."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a"); link.href = url; link.download = "proposal.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="utility-chemistry">
    <div className="utility-list-card grid gap-3">
      <label className="utility-chem-field"><span>Proposal title</span><input value={title} onChange={e => setTitle(e.target.value)}/></label>
      <label className="utility-chem-field"><span>Prepared for</span><input value={client} onChange={e => setClient(e.target.value)}/></label>
      <label className="utility-chem-field"><span>Executive summary</span><textarea rows={3} value={summary} onChange={e => setSummary(e.target.value)}/></label>
    </div>
    <form className="utility-row-actions" style={{ flexWrap: "wrap" }} onSubmit={add}>
      <label className="utility-chem-field"><span>Deliverable</span><input value={label} onChange={e => setLabel(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Amount (USD)</span><input type="number" min={0} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required/></label>
      <button className="utility-primary-button" disabled={!valid}><Plus size={14}/> Add</button>
    </form>
    <div className="utility-list-card grid gap-3"><strong>Investment</strong>
      {items.map(item => <div key={item.id} className="grid items-end gap-2 sm:grid-cols-[1fr_6rem_7rem_auto]">
        <label className="utility-chem-field"><span>Deliverable</span><input value={item.label} onChange={e => setItems(old => old.map(x => x.id === item.id ? { ...x, label: e.target.value } : x))}/></label>
        <label className="utility-chem-field"><span>Amount (USD)</span><input type="number" min={0} step="0.01" value={item.amount} onChange={e => setItems(old => old.map(x => x.id === item.id ? { ...x, amount: e.target.value } : x))}/></label>
        <label className="utility-chem-field"><span>Quantity</span><input type="number" min={1} step={1} value={item.quantity} onChange={e => setItems(old => old.map(x => x.id === item.id ? { ...x, quantity: e.target.value } : x))}/></label>
        <button type="button" className="utility-chip" aria-label={`Remove ${item.label}`} onClick={() => setItems(old => old.filter(x => x.id !== item.id))}><Trash2 size={14}/></button>
      </div>)}
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>Total: {total === null ? "—" : money(total)}</strong><div className="utility-chip-row"><button type="button" className="utility-chip" disabled={total === null || !validScope} onClick={copy}><Copy size={14}/> Copy</button><button type="button" className="utility-chip" disabled={total === null || !validScope} onClick={download}><Download size={14}/> Download</button></div></div>
      {!validScope && <p role="alert">Enter a proposal title, client and at least one named deliverable before exporting.</p>}
      {total === null && <p role="alert">Enter valid USD amounts (up to two decimal places) and positive whole quantities.</p>}
      {status && <small role="status">{status}</small>}
    </div>
  </section>;
}
