"use client";

import React, { useState } from "react";
import "./formBuilderRefinements.css";

interface FormField {
  id: string;
  label: string;
  type: "text" | "email" | "number" | "textarea" | "checkbox";
  required: boolean;
}

export function FormBuilderUtility() {
  const [title, setTitle] = useState("Student Feedback Form");
  const [fields, setFields] = useState<FormField[]>([
    { id: "1", label: "Full Name", type: "text", required: true },
    { id: "2", label: "Email Address", type: "email", required: true },
  ]);
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FormField["type"]>("text");
  const [required, setRequired] = useState(false);
  const [copied, setCopied] = useState(false);

  const addField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setFields((prev) => [...prev, { id: crypto.randomUUID(), label: label.trim(), type, required }]);
    setLabel("");
  };

  const copyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify({ title, fields }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="form-builder">
      <div className="form-builder-titlebar">
        <input
          aria-label="Form title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="button" onClick={copyJson} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700">
          {copied ? "Copied JSON!" : "Export JSON"}
        </button>
      </div>

      <form onSubmit={addField} className="form-builder-add">
        <input type="text" placeholder="Field label..." value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        <select value={type} onChange={(e) => setType(e.target.value as FormField["type"])} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
          <option value="text">Text</option>
          <option value="email">Email</option>
          <option value="number">Number</option>
          <option value="textarea">Textarea</option>
          <option value="checkbox">Checkbox</option>
        </select>
        <label className="form-builder-required"><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} /> Required</label>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Add Field</button>
      </form>

      <div className="form-builder-preview">
        <h3 className="text-sm font-semibold">{title} (Preview)</h3>
        {fields.map((f) => (
          <div key={f.id} className="form-builder-field">
            <div>
              <label className="mb-1 block text-xs text-slate-500">{f.label}{f.required && <span aria-label="required"> *</span>}</label>
              {f.type === "textarea" ? (
                <textarea required={f.required} rows={2} className="w-full rounded border border-slate-300 bg-slate-50 p-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              ) : f.type === "checkbox" ? (
                <input type="checkbox" required={f.required} />
              ) : (
                <input required={f.required} type={f.type} className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
              )}
            </div>
            <button type="button" onClick={() => setFields((prev) => prev.filter((x) => x.id !== f.id))} className="text-xs text-slate-400 hover:text-rose-500">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
