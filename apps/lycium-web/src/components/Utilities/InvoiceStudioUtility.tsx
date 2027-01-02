"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy, Download, FileText, Plus, Save, Trash2 } from "lucide-react";
import { blankInvoice, blankInvoiceItem, invoiceCurrencies, invoiceDraftStorageKey, invoiceFields,
  invoiceFilename, invoiceMoney, invoiceRateMinor, maxInvoiceItems, readInvoiceDraft, summarizeInvoice,
  type InvoiceDraft, type InvoiceItem } from "./invoiceStudioModel";
import { InvoiceResources } from "./InvoiceResources";
import "./invoiceStudio.css";

type Totals = ReturnType<typeof summarizeInvoice>;

function InvoicePreview({ draft, totals }: { draft: InvoiceDraft; totals: Totals }) {
  const money = (value: number) => invoiceMoney(value, draft.currency);
  return (
    <article className="invoice-paper" aria-label="Invoice preview">
      <header className="invoice-paper-head">
        <div><p>INVOICE</p><span>#{draft.number.trim() || "Draft"}</span></div>
        <dl><dt>Issued</dt><dd>{draft.issued || "—"}</dd><dt>Due</dt><dd>{draft.due || "—"}</dd></dl>
      </header>
      <div className="invoice-parties">
        <div><span>From</span><strong>{draft.issuer.trim() || "Your business"}</strong><p>{draft.issuerDetails}</p></div>
        <div><span>Bill to</span><strong>{draft.client.trim() || "Client"}</strong><p>{draft.clientDetails}</p></div>
      </div>
      <table aria-label="Invoice line item preview">
        <thead><tr><th scope="col">Description</th><th scope="col">Quantity</th><th scope="col">Rate</th><th scope="col">Amount</th></tr></thead>
        <tbody>{draft.items.map((item, i) => <tr key={item.id}>
          <td>{item.description.trim() || "—"}</td><td>{item.quantity || "—"}</td>
          <td>{totals.lines[i] === null ? "—" : money(invoiceRateMinor(item.rate))}</td>
          <td>{totals.lines[i] === null ? "—" : money(totals.lines[i] ?? 0)}</td>
        </tr>)}</tbody>
      </table>
      <dl className="invoice-totals"><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd>
        <dt>Tax ({totals.taxPercent}%)</dt><dd>{money(totals.tax)}</dd>
        <dt className="invoice-total-due">Total due</dt><dd className="invoice-total-due" aria-live="polite">{money(totals.total)}</dd>
      </dl>
      {draft.notes.trim() && <div className="invoice-notes"><strong>Notes & payment instructions</strong><p>{draft.notes}</p></div>}
    </article>
  );
}

export function InvoiceStudioUtility() {
  const [draft, setDraft] = useState(blankInvoice);
  const [hydrated, setHydrated] = useState(false);
  const [panel, setPanel] = useState<"edit" | "preview">("edit");
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [validate, setValidate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removedLine, setRemovedLine] = useState<{ line: InvoiceItem; index: number } | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const issueId = useId();
  const totals = summarizeInvoice(draft);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(invoiceDraftStorageKey);
      if (saved) {
        setDraft(readInvoiceDraft(saved));
        setStatus("Saved draft restored.");
      }
    } catch { setStatus("Could not restore a local draft. You can still create and download an invoice."); }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (validate || error) alertRef.current?.focus();
  }, [validate, error]);

  function revise(update: (current: InvoiceDraft) => InvoiceDraft) {
    setDraft(update);
    setDirty(true);
    setError("");
    setStatus("");
  }
  const field = <K extends Exclude<keyof InvoiceDraft, "items">>(key: K, value: InvoiceDraft[K]) =>
    revise(current => ({ ...current, [key]: value }));
  const editItem = (id: string, key: Exclude<keyof InvoiceItem, "id">, value: string) =>
    revise(current => ({ ...current, items: current.items.map(item => item.id === id ? { ...item, [key]: value } : item) }));

  function saveDraft() {
    setError("");
    try {
      localStorage.setItem(invoiceDraftStorageKey, JSON.stringify(draft));
      setDirty(false);
      setStatus("Draft saved on this device.");
    } catch { setError("Could not save on this device. Keep this tab open or download the invoice."); }
  }

  async function download() {
    setError("");
    if (totals.errors.length) {
      setPanel("edit");
      if (validate) alertRef.current?.focus();
      setValidate(true);
      return;
    }
    setValidate(false);
    setBusy(true);
    try {
      const { buildInvoicePdf } = await import("./invoiceStudioPdf");
      const bytes = await buildInvoicePdf(draft);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = invoiceFilename(draft.number);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setStatus("Invoice PDF ready.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the invoice PDF.");
    } finally { setBusy(false); }
  }

  return (
    <div className="invoice-studio" data-mode={panel} role="region" aria-label="Invoice Studio workspace">
      <header className="invoice-toolbar">
        <div><span className="invoice-eyebrow"><FileText size={14} aria-hidden="true"/> CLIENT BILLING</span>
          <h2>Make an invoice</h2><p>Personalize the details, then download a PDF to send.</p></div>
        <div className="invoice-actions">
          <button type="button" onClick={saveDraft} className="invoice-button" disabled={!hydrated}><Save size={16} aria-hidden="true"/> Save draft</button>
          <button type="button" onClick={() => void download()} className="invoice-button invoice-button-main" disabled={!hydrated || busy}><Download size={16} aria-hidden="true"/>{busy ? "Creating PDF…" : "Download PDF"}</button>
        </div>
      </header>
      <div className="invoice-status" role="status">
        {status || (dirty ? "Unsaved changes. Save draft to keep editing later." : "This draft stays in this browser. Nothing is sent to your client.")}
      </div>
      {(error || (validate && totals.errors.length > 0)) && (
        <div className="invoice-alert" role="alert" ref={alertRef} tabIndex={-1}>
          {error || <><strong>Finish the invoice before downloading.</strong><ul>{totals.errors.map(issue => <li key={issue}>{issue}</li>)}</ul></>}
        </div>
      )}
      <div className="invoice-switch" role="group" aria-label="Invoice view">
        <button type="button" className="invoice-button" aria-pressed={panel === "edit"} onClick={() => setPanel("edit")}>Edit invoice</button>
        <button type="button" className="invoice-button" aria-pressed={panel === "preview"} onClick={() => setPanel("preview")}>Preview invoice</button>
      </div>
      <div className="invoice-workspace">
        <div className="invoice-editor" role="region" aria-label="Invoice editor">
          <InvoiceResources draft={draft} apply={next => { setRemovedLine(null); revise(() => next); }}/>
          <fieldset disabled={!hydrated}>
            <legend>Invoice details</legend>
            <div className="invoice-form-grid">
              <label><span>Invoice number</span><input required value={draft.number} placeholder="INV-001" maxLength={invoiceFields.number} onChange={e => field("number", e.target.value)}/></label>
              <label><span>Currency</span><select value={draft.currency} onChange={e => field("currency", e.target.value as InvoiceDraft["currency"])}>{invoiceCurrencies.map(code => <option key={code}>{code}</option>)}</select></label>
              <label><span>Issue date</span><input type="date" required value={draft.issued} onChange={e => field("issued", e.target.value)}/></label>
              <label><span>Due date <small>optional</small></span><input type="date" value={draft.due} min={draft.issued || undefined} onChange={e => field("due", e.target.value)}/></label>
            </div>
          </fieldset>
          <fieldset disabled={!hydrated}>
            <legend>Who’s it for?</legend>
            <div className="invoice-form-grid">
              <label><span>Your name or business</span><input required value={draft.issuer} maxLength={invoiceFields.issuer} onChange={e => field("issuer", e.target.value)}/></label>
              <label><span>Client name</span><input required value={draft.client} maxLength={invoiceFields.client} onChange={e => field("client", e.target.value)}/></label>
              <label><span>Your address or contact <small>optional</small></span><textarea rows={2} value={draft.issuerDetails} maxLength={invoiceFields.issuerDetails} onChange={e => field("issuerDetails", e.target.value)}/></label>
              <label><span>Client address or contact <small>optional</small></span><textarea rows={2} value={draft.clientDetails} maxLength={invoiceFields.clientDetails} onChange={e => field("clientDetails", e.target.value)}/></label>
            </div>
          </fieldset>
          <fieldset disabled={!hydrated}>
            <legend>What are you billing for?</legend>
            {draft.items.map((item, i) => (
              <div className="invoice-line" role="group" aria-label={`Line item ${i + 1}`} key={item.id}>
                <label className="invoice-line-name"><span>Description</span><input required value={item.description} placeholder="e.g. Website design" maxLength={200} onChange={e => editItem(item.id, "description", e.target.value)}/></label>
                <label><span>Quantity</span><input inputMode="decimal" required value={item.quantity} maxLength={10} onChange={e => editItem(item.id, "quantity", e.target.value)}/></label>
                <label><span>Rate</span><input inputMode="decimal" required value={item.rate} placeholder="0.00" maxLength={10} onChange={e => editItem(item.id, "rate", e.target.value)}/></label>
                <div className="invoice-line-actions"><button type="button" className="invoice-button invoice-remove" disabled={draft.items.length >= maxInvoiceItems} aria-label={`Duplicate line ${i + 1}`} onClick={() => {
                  const id = crypto.randomUUID();
                  revise(current => ({ ...current, items: current.items.flatMap(line => line.id === item.id ? [line, { ...line, id }] : [line]) }));
                }}><Copy size={15} aria-hidden="true"/></button>
                <button type="button" className="invoice-button invoice-remove" disabled={draft.items.length === 1} aria-label={`Remove line ${i + 1}`} onClick={() => { setRemovedLine({ line: item, index: i }); revise(current => ({ ...current, items: current.items.filter(line => line.id !== item.id) })); }}><Trash2 size={15} aria-hidden="true"/></button></div>
              </div>
            ))}
            {removedLine && <div className="invoice-add-row"><span>Line removed: {removedLine.line.description || "Untitled"}</span><button type="button" className="invoice-button" disabled={draft.items.length >= maxInvoiceItems} onClick={() => { const { line, index } = removedLine; revise(current => { const items = [...current.items]; items.splice(index, 0, line); return { ...current, items }; }); setRemovedLine(null); }}>Undo line removal</button></div>}
            <div className="invoice-add-row">
              <button type="button" className="invoice-button" disabled={draft.items.length >= maxInvoiceItems} onClick={() => {
                const id = crypto.randomUUID();
                revise(current => ({ ...current, items: [...current.items, blankInvoiceItem(id)] }));
              }}><Plus size={16} aria-hidden="true"/> Add line item</button>
              <label><span>Tax % <small>optional</small></span><input value={draft.tax} inputMode="decimal" placeholder="0" maxLength={invoiceFields.tax} aria-describedby={issueId} onChange={e => field("tax", e.target.value)}/></label>
            </div>
            <small id={issueId} className="invoice-hint">Enter a percentage only if it applies to this invoice.</small>
          </fieldset>
          <fieldset disabled={!hydrated}>
            <legend>Payment notes</legend>
            <label><span>Notes or payment instructions <small>optional</small></span><textarea rows={3} value={draft.notes} maxLength={invoiceFields.notes} onChange={e => field("notes", e.target.value)} placeholder="How should your client pay?"/></label>
          </fieldset>
        </div>
        <section className="invoice-preview">
          <p className="invoice-preview-label">DOCUMENT PREVIEW <span>{totals.errors.length ? "Draft" : "Ready to download"}</span></p>
          <InvoicePreview draft={draft} totals={totals}/>
        </section>
      </div>
    </div>
  );
}
