"use client";

import { useState } from "react";
import { Copy, Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type LineItem = { id: string; label: string; amount: number };
const money = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function ProposalBuilderUtility() {
  const [client, setClient] = useState("Acme Corp"), [title, setTitle] = useState("Website Redesign Proposal"), [summary, setSummary] = useState("Modernize the marketing site and improve conversion.");
  const [items, setItems] = useState<LineItem[]>([{ id: "1", label: "Discovery & Architecture", amount: 1500 }, { id: "2", label: "UI Design & Development", amount: 3500 }]);
  const [label, setLabel] = useState(""), [amount, setAmount] = useState("1000");
  const [discountPercent, setDiscountPercent] = useState("0"), [taxPercent, setTaxPercent] = useState("0");
  const [status, setStatus] = useState("");
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const discount = subtotal * (Number(discountPercent) || 0) / 100;
  const taxable = subtotal - discount;
  const tax = taxable * (Number(taxPercent) || 0) / 100;
  const total = taxable + tax;
  const valid = !!label.trim() && !!amount.trim() && Number.isFinite(Number(amount)) && Number(amount) >= 0;
  const add = (event: React.FormEvent) => {
    event.preventDefault(); if (!valid) return;
    setItems(old => [...old, { id: crypto.randomUUID(), label: label.trim(), amount: Number(amount) }]); setLabel("");
  };
  const markdown = `# ${title}\n**Prepared for:** ${client}\n\n## Summary\n${summary}\n\n## Investment\n${items.map(item => `- ${item.label}: ${money(item.amount)}`).join("\n")}\n\nSubtotal: ${money(subtotal)}\nDiscount (${discountPercent}%): −${money(discount)}\nTax (${taxPercent}%): ${money(tax)}\n\n**Total:** ${money(total)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(markdown); setStatus("Markdown copied."); }
    catch { setStatus("Clipboard unavailable. Download the proposal instead."); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a"); link.href = url; link.download = "proposal.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="utility-chemistry proposal-builder-workspace">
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
    <div className="utility-list-card proposal-builder-investment"><strong>Investment</strong>
      {items.map(item => <div key={item.id} className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_auto]">
        <label className="utility-chem-field"><span>Deliverable</span><input value={item.label} onChange={e => setItems(old => old.map(x => x.id === item.id ? { ...x, label: e.target.value } : x))}/></label>
        <label className="utility-chem-field"><span>Amount (USD)</span><input type="number" min={0} step="any" value={item.amount} onChange={e => { const value = e.target.valueAsNumber; if (Number.isFinite(value) && value >= 0) setItems(old => old.map(x => x.id === item.id ? { ...x, amount: value } : x)); }}/></label>
        <button type="button" className="utility-chip" aria-label={`Remove ${item.label}`} onClick={() => setItems(old => old.filter(x => x.id !== item.id))}><Trash2 size={14}/></button>
      </div>)}
      <div className="proposal-builder-adjustments"><label className="utility-chem-field"><span>Discount (%)</span><input type="number" min="0" max="100" step="any" value={discountPercent} onChange={event=>setDiscountPercent(event.target.value)}/></label><label className="utility-chem-field"><span>Tax on discounted subtotal (%)</span><input type="number" min="0" max="100" step="any" value={taxPercent} onChange={event=>setTaxPercent(event.target.value)}/></label></div>
      <dl className="proposal-builder-totals"><div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div><div><dt>Discount</dt><dd>−{money(discount)}</dd></div><div><dt>Tax</dt><dd>{money(tax)}</dd></div><div className="proposal-builder-grand-total"><dt>Total investment</dt><dd>{money(total)}</dd></div></dl>
      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}><span>{status && <small role="status">{status}</small>}</span><div className="utility-chip-row"><button type="button" className="utility-chip" onClick={copy}><Copy size={14}/> Copy</button><button type="button" className="utility-chip" onClick={download}><Download size={14}/> Download</button></div></div>
      {status && <small role="status">{status}</small>}
    </div>
  </section>;
}
