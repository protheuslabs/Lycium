"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Download, Trash2 } from "lucide-react";
import { FORM_TYPES, formConstraintError, formResponseValues, formSubmissionsCsv, validateFormValues, visibleFormFields, type FormField, type FormFieldType, type FormSubmission, type FormValues } from "./formBuilderModel";
import "./formBuilderRefinements.css";

const KEY = "lycium-form-builder-v2";
const initial: FormField[] = [
  { id: "name", label: "Full Name", type: "text", required: true },
  { id: "email", label: "Email Address", type: "email", required: true },
];

function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FormBuilderUtility() {
  const [title, setTitle] = useState("Student Feedback Form");
  const [fields, setFields] = useState<FormField[]>(initial);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FormFieldType>("text");
  const [required, setRequired] = useState(false);
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { title: string; fields: FormField[]; submissions: FormSubmission[] };
        if (typeof saved.title === "string" && Array.isArray(saved.fields) && Array.isArray(saved.submissions)) {
          setTitle(saved.title); setFields(saved.fields); setSubmissions(saved.submissions);
        }
      }
    } catch { /* Keep starter form */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify({ title, fields, submissions })); } catch { setMessage("Browser storage is unavailable."); }
  }, [title, fields, submissions, loaded]);
  const update = (id: string, patch: Partial<FormField>) => {
    setFields(current => current.map(field => field.id === id ? { ...field, ...patch } : field));
    if (patch.type !== undefined) {
      setFields(current => current.map(field => field.id === id ? { ...field, min: undefined, max: undefined } : field));
      setValues(current => { const next = { ...current }; delete next[id]; return next; });
      setErrors(current => { const next = { ...current }; delete next[id]; return next; });
    }
  };
  const canMove = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return false;
    const next = [...fields]; [next[index], next[target]] = [next[target], next[index]];
    return !next.some((field, i) => field.condition && !next.slice(0, i).some(f => f.id === field.condition?.fieldId));
  };
  const move = (index: number, delta: number) => setFields(current => {
    const target = index + delta; if (target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target], next[index]];
    return next.some((field, i) => field.condition && !next.slice(0, i).some(f => f.id === field.condition?.fieldId)) ? current : next;
  });
  const hasInvalidBounds = fields.some(field => formConstraintError(field));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (hasInvalidBounds) return;
    const issues = validateFormValues(fields, values); setErrors(issues);
    if (Object.keys(issues).length) return;
    setSubmissions(current => [...current, { id: crypto.randomUUID(), submittedAt: new Date().toISOString(), values: formResponseValues(fields, values) }]);
    setValues({}); setMessage("Response saved on this device.");
  };
  // The initial render contains only placeholders until browser state is restored.
  // Do not expose editable defaults or export actions before initialization.
  if (!loaded) return <div className="form-builder" aria-busy="true"><p role="status">Loading saved form…</p></div>;
  return <div className="form-builder">
    <div className="form-builder-titlebar"><label>Form title<input value={title} onChange={e => setTitle(e.target.value)}/></label>
      <div className="form-builder-actions">
        <button type="button" disabled={hasInvalidBounds} onClick={() => download(JSON.stringify({ title, fields }, null, 2), "form.json", "application/json")}>Export form</button>
        <button type="button" disabled={!submissions.length} onClick={() => download(formSubmissionsCsv(fields, submissions), "responses.csv", "text/csv")}><Download size={14}/> Responses CSV</button>
      </div>
    </div>
    <form className="form-builder-add" onSubmit={event => { event.preventDefault(); if (!label.trim()) return; setFields(current => [...current, { id: crypto.randomUUID(), label: label.trim(), type, required }]); setLabel(""); }}>
      <input aria-label="New field label" value={label} onChange={e => setLabel(e.target.value)} required placeholder="Field label"/>
      <select aria-label="New field type" value={type} onChange={e => setType(e.target.value as FormFieldType)}>{FORM_TYPES.map(t => <option key={t}>{t}</option>)}</select>
      <label><input type="checkbox" checked={required} onChange={e => setRequired(e.target.checked)}/> Required</label><button type="submit">Add field</button>
    </form>
    {message && <p role="status">{message}</p>}
    <div className="form-builder-columns"><section className="form-builder-fields"><h3>Fields</h3>
      {fields.map((field, index) => <div className="form-builder-field-edit" key={field.id}>
        <label>Label<input value={field.label} onChange={e => update(field.id, { label: e.target.value })}/></label>
        <select aria-label={`Field ${index + 1} type`} value={field.type} onChange={e => update(field.id, { type: e.target.value as FormFieldType })}>{FORM_TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <label><input type="checkbox" checked={field.required} onChange={e => update(field.id, { required: e.target.checked })}/> Required</label>
        {field.type !== "checkbox" && <div><label>Minimum {field.type === "number" ? "value" : "length"}<input type="number" step={field.type === "number" ? "any" : "1"} value={field.min ?? ""} onChange={e => update(field.id, { min: e.target.value })}/></label>
          <label>Maximum {field.type === "number" ? "value" : "length"}<input type="number" step={field.type === "number" ? "any" : "1"} value={field.max ?? ""} onChange={e => update(field.id, { max: e.target.value })}/></label></div>}
        {formConstraintError(field) && <p role="alert">{formConstraintError(field)}</p>}
        <label>Show when<select value={field.condition?.fieldId ?? ""} onChange={e => update(field.id, { condition: e.target.value ? { fieldId: e.target.value, equals: "" } : undefined })}>
          <option value="">Always</option>{fields.slice(0, index).map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        {field.condition && <label>Equals<input value={field.condition.equals} onChange={e => update(field.id, { condition: { ...field.condition!, equals: e.target.value } })}/></label>}
        <div className="form-builder-field-actions"><button type="button" aria-label="Move up" disabled={!canMove(index, -1)} onClick={() => move(index, -1)}><ArrowUp size={14}/></button>
          <button type="button" aria-label="Move down" disabled={!canMove(index, 1)} onClick={() => move(index, 1)}><ArrowDown size={14}/></button>
          <button type="button" aria-label="Delete field" onClick={() => setFields(current => current.filter(f => f.id !== field.id).map(f => f.condition?.fieldId === field.id ? { ...f, condition: undefined } : f))}><Trash2 size={14}/></button></div>
      </div>)}
    </section>
    <form className="form-builder-preview" onSubmit={submit} noValidate><h3>{title || "Untitled form"}</h3><small>Local response preview</small>
      {visibleFormFields(fields, values).map(field => <div className="form-builder-preview-field" key={field.id}>
        <label htmlFor={field.id}>{field.label}{field.required ? " *" : ""}</label>
        {field.type === "textarea" ? <textarea id={field.id} value={values[field.id] ?? ""} onChange={e => setValues(v => ({ ...v, [field.id]: e.target.value }))}/>
          : <input id={field.id} type={field.type} {...(field.type === "checkbox" ? { checked: values[field.id] === "true" } : { value: values[field.id] ?? "" })}
            onChange={e => setValues(v => ({ ...v, [field.id]: field.type === "checkbox" ? String(e.target.checked) : e.target.value }))}/>}
        {errors[field.id] && <span role="alert">{errors[field.id]}</span>}
      </div>)}
      <button type="submit" disabled={hasInvalidBounds}>Save response</button><p>{submissions.length} local response(s)</p>
    </form></div>
  </div>;
}
