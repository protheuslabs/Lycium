"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useState } from "react";
import { Copy, Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type LineItem = { id: string; label: string; amount: number };
const money = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function ProposalBuilderUtility() {
  const [client, setClient] = useState("Acme Corp"), [title, setTitle] = useState("Website Redesign Proposal"), [summary, setSummary] = useState("Modernize the marketing site and improve conversion.");
  const [items, setItems] = useState<LineItem[]>([{ id: "1", label: "Discovery & Architecture", amount: 1500 }, { id: "2", label: "UI Design & Development", amount: 3500 }]);
  const [label, setLabel] = useState(""), [amount, setAmount] = useState("1000");
  const [status, setStatus] = useState("");
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const valid = !!label.trim() && !!amount.trim() && Number.isFinite(Number(amount)) && Number(amount) >= 0;
  const add = (event: React.FormEvent) => {
    event.preventDefault(); if (!valid) return;
    setItems(old => [...old, { id: crypto.randomUUID(), label: label.trim(), amount: Number(amount) }]); setLabel("");
  };
  const markdown = `# ${title}\n**Prepared for:** ${client}\n\n## Summary\n${summary}\n\n## Investment\n${items.map(item => `- ${item.label}: ${money(item.amount)}`).join("\n")}\n\n**Total:** ${money(total)}`;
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
      <div className="utility-row-actions"><UtilityCopyButton label="Copy investment breakdown" text={[...items.map(i => `${i.label}: ${money(i.amount)}`), `Total: ${money(total)}`].join("\n")}/></div>
    <div className="utility-list-card grid gap-3">
      <label className="utility-chem-field"><span>Proposal title</span><input value={title} onChange={e => setTitle(e.target.value)}/></label>
      <label className="utility-chem-field"><span>Prepared for</span><input value={client} onChange={e => setClient(e.target.value)}/></label>
      <label className="utility-chem-field"><span>Executive summary</span><textarea rows={3} value={summary} onChange={e => setSummary(e.target.value)}/></label>
    </div>
    <form className="utility-row-actions" style={{ flexWrap: "wrap" }} onSubmit={add}>
      <label className="utility-chem-field"><span>Deliverable</span><input value={label} onChange={e => setLabel(e.target.value)} required/></label>
      <label className="utility-chem-field"><span>Amount (USD)</span><input type="number" min={0} step="any" value={amount} onChange={e => setAmount(e.target.value)} required/></label>
      <button className="utility-primary-button" disabled={!valid}><Plus size={14}/> Add</button>
    </form>
    <div className="utility-list-card grid gap-3"><strong>Investment</strong>
      {items.map(item => <div key={item.id} className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_auto]">
        <label className="utility-chem-field"><span>Deliverable</span><input value={item.label} onChange={e => setItems(old => old.map(x => x.id === item.id ? { ...x, label: e.target.value } : x))}/></label>
        <label className="utility-chem-field"><span>Amount (USD)</span><input type="number" min={0} step="any" value={item.amount} onChange={e => { const value = e.target.valueAsNumber; if (Number.isFinite(value) && value >= 0) setItems(old => old.map(x => x.id === item.id ? { ...x, amount: value } : x)); }}/></label>
        <button type="button" className="utility-chip" aria-label={`Remove ${item.label}`} onClick={() => setItems(old => old.filter(x => x.id !== item.id))}><Trash2 size={14}/></button>
      </div>)}
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><strong>Total: {money(total)}</strong><div className="utility-chip-row"><button type="button" className="utility-chip" onClick={copy}><Copy size={14}/> Copy</button><button type="button" className="utility-chip" onClick={download}><Download size={14}/> Download</button></div></div>
      {status && <small role="status">{status}</small>}
    </div>
  </section>;
}
