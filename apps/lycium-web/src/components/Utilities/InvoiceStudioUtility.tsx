"use client";

import { useState } from "react";
import { Plus, Printer, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type LineItem = { id: string; description: string; qty: number; rate: number };

export function InvoiceStudioUtility() {
  const [issuer, setIssuer] = useState("Your Name / Studio");
  const [client, setClient] = useState("Client Name");
  const [taxPct, setTaxPct] = useState("0");
  const [items, setItems] = useState<LineItem[]>([{ id: "l1", description: "Consulting / Design", qty: 2, rate: 75 }]);

  const subtotal = items.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const tax = subtotal * ((Number(taxPct) || 0) / 100);
  const total = subtotal + tax;

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>From</span><input value={issuer} onChange={(e) => setIssuer(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Bill To</span><input value={client} onChange={(e) => setClient(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Tax (%)</span><input type="number" min={0} value={taxPct} onChange={(e) => setTaxPct(e.target.value)} /></label>
      </div>

      <div className="utility-list-card">
        {items.map((item) => (
          <div key={item.id} className="utility-row-actions" style={{ flexWrap: "wrap" }}>
            <input
              aria-label="Line item description"
              value={item.description}
              onChange={(e) => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, description: e.target.value } : i)))}
              style={{ flex: "1 1 160px" }}
            />
            <input
              type="number"
              min={1}
              aria-label="Quantity"
              value={item.qty}
              onChange={(e) => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, qty: Number(e.target.value) || 1 } : i)))}
              style={{ width: 60 }}
            />
            <input
              type="number"
              min={0}
              aria-label="Rate"
              value={item.rate}
              onChange={(e) => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, rate: Number(e.target.value) || 0 } : i)))}
              style={{ width: 80 }}
            />
            <button type="button" className="utility-chip" aria-label="Remove line item" onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
              <Trash2 size={12} />
            </button>
          </div>
        ))}
        <button type="button" className="utility-chip" onClick={() => setItems((curr) => [...curr, { id: `l-${Date.now()}`, description: "New item", qty: 1, rate: 50 }])}>
          <Plus size={13} /> Add line item
        </button>
      </div>

      <div className="utility-data-results">
        <div><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
        <div><span>Total (incl. tax)</span><strong>${total.toFixed(2)}</strong></div>
      </div>

      <button type="button" className="utility-primary-button" onClick={() => window.print()}>
        <Printer size={14} /> Print / Save PDF
      </button>
    </div>
  );
}
