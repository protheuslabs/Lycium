"use client";

import React, { useState } from "react";

interface LineItem {
  id: string;
  label: string;
  amount: number;
}

export function ProposalBuilderUtility() {
  const [client, setClient] = useState("Acme Corp");
  const [title, setTitle] = useState("Website Redesign Proposal");
  const [summary, setSummary] = useState("Modernize the marketing site and improve conversion.");
  const [items, setItems] = useState<LineItem[]>([
    { id: "1", label: "Discovery & Architecture", amount: 1500 },
    { id: "2", label: "UI Design & Development", amount: 3500 },
  ]);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("1000");
  const [copied, setCopied] = useState(false);

  const total = items.reduce((s, i) => s + i.amount, 0);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setItems((prev) => [...prev, { id: crypto.randomUUID(), label: label.trim(), amount: Number(amount) || 0 }]);
    setLabel("");
  };

  const copyMarkdown = async () => {
    const md = `# ${title}\n**Prepared for:** ${client}\n\n## Summary\n${summary}\n\n## Investment\n${items
      .map((i) => `- ${i.label}: $${i.amount.toLocaleString()}`)
      .join("\n")}\n\n**Total:** $${total.toLocaleString()}`;
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Proposal title" className="rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
        <input type="text" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Client name" className="rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
        <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Executive summary..." className="sm:col-span-2 rounded border border-slate-300 bg-slate-50 p-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
      </div>

      <form onSubmit={addItem} className="flex flex-wrap gap-2">
        <input type="text" placeholder="Deliverable..." value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Add</button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between">
              <span>{i.label}</span>
              <div className="flex items-center gap-3">
                <span className="font-medium">${i.amount.toLocaleString()}</span>
                <button type="button" onClick={() => setItems((prev) => prev.filter((x) => x.id !== i.id))} className="text-xs text-slate-400 hover:text-rose-500">×</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
          <span className="font-bold">Total: ${total.toLocaleString()}</span>
          <button type="button" onClick={copyMarkdown} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
            {copied ? "Copied Markdown!" : "Copy Markdown"}
          </button>
        </div>
      </div>
    </div>
  );
}
