"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import { formatDatabaseValue, type DatabaseColumnInfo } from "../../runtime/databaseRuntime";

export type RowDialogState = { mode: "insert" | "update"; row?: Record<string, unknown> };

export function DatabaseRowDialog({
  columns,
  primaryKeys,
  rowDialog,
  onClose,
  onSave,
}: {
  columns: DatabaseColumnInfo[];
  primaryKeys: Set<string>;
  rowDialog: RowDialogState;
  onClose: () => void;
  onSave: (values: Record<string, string>) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(columns.map((column) => [
    column.name,
    rowDialog.row?.[column.name] === null || rowDialog.row?.[column.name] === undefined ? "" : formatDatabaseValue(rowDialog.row[column.name]),
  ])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const shownColumns = columns.filter((column) => rowDialog.mode === "update" || (!column.identity && !column.defaultExpression));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try { await onSave(values); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The row could not be saved."); }
    finally { setSaving(false); }
  };

  return <div className="database-studio-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="database-studio-row-dialog" role="dialog" aria-modal="true" aria-labelledby="database-row-dialog-title" onSubmit={(event) => void submit(event)}>
      <header><div><strong id="database-row-dialog-title">{rowDialog.mode === "insert" ? "Add row" : "Edit row"}</strong><small>Values are submitted as PostgreSQL parameters.</small></div><button type="button" aria-label="Close row editor" onClick={onClose}><X size={16}/></button></header>
      <div className="database-studio-row-fields">{shownColumns.map((column) => <label key={column.name}>
        <span>{column.name}<small>{column.dataType}{column.primaryKey ? " · primary key" : ""}{column.defaultExpression ? " · default" : ""}</small></span>
        {column.dataType.toLocaleLowerCase().includes("json")
          ? <textarea value={values[column.name] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [column.name]: event.target.value }))} disabled={rowDialog.mode === "update" && primaryKeys.has(column.name)} rows={3}/>
          : <input value={values[column.name] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [column.name]: event.target.value }))} disabled={rowDialog.mode === "update" && primaryKeys.has(column.name)} placeholder={column.defaultExpression ? "Uses database default when blank" : column.nullable ? "Blank becomes NULL for this type" : "Required"}/>}
      </label>)}</div>
      {error && <p role="alert"><AlertCircle size={14}/>{error}</p>}
      <footer><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="is-primary" disabled={saving}>{saving ? "Saving…" : rowDialog.mode === "insert" ? "Insert row" : "Save changes"}</button></footer>
    </form>
  </div>;
}
