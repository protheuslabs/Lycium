"use client";

import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Copy, Download, Trash2 } from "lucide-react";
import "./formBuilderRefinements.css";

type FieldType = "text" | "email" | "number" | "textarea" | "checkbox";
interface FormField { id: string; label: string; type: FieldType; required: boolean }
const fieldTypes: FieldType[] = ["text", "email", "number", "textarea", "checkbox"];

export function FormBuilderUtility() {
  const [title, setTitle] = useState("Student Feedback Form");
  const [fields, setFields] = useState<FormField[]>([
    { id: "1", label: "Full Name", type: "text", required: true },
    { id: "2", label: "Email Address", type: "email", required: true },
  ]);
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FieldType>("text");
  const [required, setRequired] = useState(false);
  const [message, setMessage] = useState("");

  const addField = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;
    setFields((current) => [...current, { id: crypto.randomUUID(), label: label.trim(), type, required }]);
    setLabel(""); setMessage("Field added.");
  };
  const updateField = (id: string, changes: Partial<Omit<FormField, "id">>) => {
    setFields((current) => current.map((field) => field.id === id ? { ...field, ...changes } : field));
    setMessage("");
  };
  const moveField = (index: number, offset: number) => {
    setFields((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setMessage("");
  };
  const exportJson = async (mode: "copy" | "download") => {
    if (!title.trim() || fields.some((field) => !field.label.trim())) {
      setMessage("Enter a form title and a label for every field before exporting."); return;
    }
    const json = JSON.stringify({ title: title.trim(), fields: fields.map((field) => ({ ...field, label: field.label.trim() })) }, null, 2);
    try {
      if (mode === "copy") { await navigator.clipboard.writeText(json); setMessage("Form JSON copied."); return; }
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = "form.json"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage("Form JSON downloaded.");
    } catch { setMessage("Clipboard access is unavailable. Download the JSON instead."); }
  };

  return (
    <div className="form-builder">
      <div className="form-builder-titlebar">
        <label>Form title<input aria-label="Form title" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="form-builder-actions">
          <button type="button" onClick={() => void exportJson("copy")}><Copy size={14}/> Copy JSON</button>
          <button type="button" onClick={() => void exportJson("download")}><Download size={14}/> Download</button>
        </div>
      </div>
      <form onSubmit={addField} className="form-builder-add">
        <input aria-label="New field label" placeholder="Field label" value={label} onChange={(event) => setLabel(event.target.value)} required />
        <select aria-label="New field type" value={type} onChange={(event) => setType(event.target.value as FieldType)}>{fieldTypes.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select>
        <label className="form-builder-required"><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} /> Required</label>
        <button type="submit" className="form-builder-add-button">Add field</button>
      </form>
      {message && <p className="form-builder-message" role="status">{message}</p>}
      <div className="form-builder-columns">
        <section className="form-builder-fields" aria-label="Field editor">
          <h3>Fields <small>{fields.length}</small></h3>
          {fields.length === 0 && <p className="form-builder-empty">Add a field to start building the form.</p>}
          {fields.map((field, index) => <div key={field.id} className="form-builder-field-edit">
            <div className="form-builder-field-number">Field {index + 1}</div>
            <label>Label<input aria-label={`Field ${index + 1} label`} value={field.label} onChange={(event) => updateField(field.id, { label: event.target.value })} /></label>
            <div className="form-builder-field-options">
              <select aria-label={`Field ${index + 1} type`} value={field.type} onChange={(event) => updateField(field.id, { type: event.target.value as FieldType })}>{fieldTypes.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select>
              <label className="form-builder-required"><input type="checkbox" checked={field.required} onChange={(event) => updateField(field.id, { required: event.target.checked })}/> Required</label>
              <div className="form-builder-field-actions">
                <button type="button" aria-label={`Move field ${index + 1} up`} disabled={index === 0} onClick={() => moveField(index, -1)}><ArrowUp size={14}/></button>
                <button type="button" aria-label={`Move field ${index + 1} down`} disabled={index === fields.length - 1} onClick={() => moveField(index, 1)}><ArrowDown size={14}/></button>
                <button type="button" aria-label={`Delete field ${index + 1}`} onClick={() => setFields((current) => current.filter((item) => item.id !== field.id))}><Trash2 size={14}/></button>
              </div>
            </div>
          </div>)}
        </section>
        <form className="form-builder-preview" onSubmit={(event) => { event.preventDefault(); setMessage("Preview validation passed. No response was submitted."); }}>
          <div className="form-builder-preview-heading"><small>Live preview</small><h3>{title || "Untitled form"}</h3></div>
          {fields.map((field) => <div key={`${field.id}-${field.type}`} className="form-builder-preview-field">
            <label htmlFor={`preview-${field.id}`}>{field.label || "Untitled field"}{field.required && <span> *</span>}</label>
            {field.type === "textarea" ? <textarea id={`preview-${field.id}`} required={field.required} rows={3}/> : <input id={`preview-${field.id}`} type={field.type} required={field.required}/>}
          </div>)}
          {fields.length > 0 && <button type="submit">Validate preview</button>}
        </form>
      </div>
    </div>
  );
}
