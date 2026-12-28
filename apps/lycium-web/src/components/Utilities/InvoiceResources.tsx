"use client";
import { useEffect, useState } from "react";
import { blankInvoice, readInvoiceDraft, type InvoiceDraft } from "./invoiceStudioModel";

type Client = { id: string; name: string; details: string };
type Template = { id: string; name: string; draft: InvoiceDraft };
type Resources = { clients: Client[]; templates: Template[]; sequence: number; status: Record<string, string> };
const key = "lycium-invoice-resources-v1";
const empty = (): Resources => ({ clients: [], templates: [], sequence: 0, status: {} });
export function InvoiceResources({ draft, apply }: { draft: InvoiceDraft; apply: (d: InvoiceDraft) => void }) {
  const [data, setData] = useState<Resources>(empty);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw) as Resources;
        if (Array.isArray(saved.clients) && Array.isArray(saved.templates) && Number.isSafeInteger(saved.sequence) && saved.status)
          setData(saved);
      }
    } catch { setMessage("Saved invoice resources could not be restored."); }
    setReady(true);
  }, []);
  function persist(next: Resources) {
    try { localStorage.setItem(key, JSON.stringify(next)); setData(next); setMessage("Saved on this device."); return true; }
    catch { setMessage("Could not save invoice resources on this device."); return false; }
  }
  function matchingStatusKey(number: string) {
    const trimmed = number.trim();
    if (Object.hasOwn(data.status, trimmed)) return trimmed;
    const matches = Object.keys(data.status).filter(key => key.trim() === trimmed);
    return matches.length === 1 ? matches[0] : undefined;
  }
  const statusKey = matchingStatusKey(draft.number);
  function number() {
    let sequence = data.sequence + 1;
    const currentNumber = draft.number.trim();
    const used = (candidate: number) => {
      const formatted = `INV-${String(candidate).padStart(4, "0")}`;
      return formatted === currentNumber || Object.keys(data.status).some(key => key.trim() === formatted);
    };
    while (Number.isSafeInteger(sequence) && used(sequence)) sequence++;
    if (!Number.isSafeInteger(sequence)) { setMessage("Cannot assign another invoice number."); return; }
    if (persist({ ...data, sequence })) apply({ ...draft, number: `INV-${String(sequence).padStart(4, "0")}` });
  }
  return <details className="invoice-resources">
    <summary>Clients, templates and payment status</summary>
    <fieldset disabled={!ready}>
      <div className="invoice-add-row">
        <button type="button" className="invoice-button" onClick={number}>Assign next number</button>
        <label><span>Payment status</span><select disabled={!draft.number.trim()} value={statusKey ? data.status[statusKey] : "Draft"}
          onChange={e => persist({ ...data, status: { ...data.status, [draft.number.trim()]: e.target.value } })}>
          {["Draft", "Sent", "Paid", "Overdue", "Void"].map(s => <option key={s}>{s}</option>)}
        </select></label>
      </div>
      <div className="invoice-add-row">
        <button type="button" className="invoice-button" disabled={!draft.client.trim()} onClick={() =>
          persist({ ...data, clients: [...data.clients.filter(c => c.name !== draft.client.trim()), { id: crypto.randomUUID(), name: draft.client.trim(), details: draft.clientDetails }] })}>Save client</button>
        <label><span>Use saved client</span><select value="" onChange={e => {
          const client = data.clients.find(c => c.id === e.target.value);
          if (client) apply({ ...draft, client: client.name, clientDetails: client.details });
        }}><option value="">Select client</option>{data.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <div className="invoice-add-row">
        <button type="button" className="invoice-button" onClick={() => {
          const template = { ...draft, number: "", issued: "", due: "", client: "", clientDetails: "" };
          persist({ ...data, templates: [...data.templates, { id: crypto.randomUUID(), name: `Template ${data.templates.length + 1}`, draft: template }] });
        }}>Save template</button>
        <label><span>Apply template</span><select value="" onChange={e => {
          const template = data.templates.find(t => t.id === e.target.value);
          if (!template) return;
          try { const restored = readInvoiceDraft(JSON.stringify(template.draft)); apply({ ...blankInvoice(), ...restored }); }
          catch { setMessage("This template is invalid."); }
        }}><option value="">Select template</option>{data.templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      </div>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </details>;
}
