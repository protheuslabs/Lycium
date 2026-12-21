"use client";

import { useMemo, useState } from "react";
import type { DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import { buildTableAlterDdl, DATABASE_COLUMN_TYPES, type DatabaseColumnType, type TableColumnChange } from "./databaseStudioModel";

export function DatabaseTableAlterDesigner({ schema, onApply, onBack }: {
  schema: DatabaseSchemaSnapshot; onApply: (sql: string) => Promise<void>; onBack: () => void;
}) {
  const tables = schema.tables.filter(table => table.kind === "table");
  const [index, setIndex] = useState(0);
  const table = tables[index];
  const initial = (selected: typeof table): TableColumnChange[] => selected?.columns.map(column => ({ originalName: column.name, name: column.name, required: !column.nullable })) ?? [];
  const [columns, setColumns] = useState<TableColumnChange[]>(() => initial(table));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => {
    try { return { sql: table ? buildTableAlterDdl(table, columns) : "", error: "" }; }
    catch (reason) { return { sql: "", error: reason instanceof Error ? reason.message : "Invalid changes." }; }
  }, [table, columns]);
  const update = (i: number, changes: Partial<TableColumnChange>) => setColumns(current => current.map((column, n) => n === i ? { ...column, ...changes } : column));
  return <div className="database-studio-designer-layout">
    <div className="database-studio-designer-tables">
      <button type="button" onClick={onBack}>Create new tables</button>
      <label>Existing table <select value={index} onChange={event => { const next = Number(event.target.value); setIndex(next); setColumns(initial(tables[next])); setError(""); }}>
        {tables.map((item, i) => <option key={i} value={i}>{item.schema}.{item.name}</option>)}
      </select></label>
      {table && <article className="database-studio-designer-table">
        {columns.map((column, i) => <div className="database-studio-designer-column" key={column.originalName ?? `new-${i}`}>
          <input aria-label={`Column ${i + 1} name`} value={column.name} onChange={event => update(i, { name: event.target.value })}/>
          <select aria-label={`Column ${i + 1} type`} value={column.type ?? ""} onChange={event => update(i, { type: event.target.value as DatabaseColumnType || undefined })}>
            {column.originalName && <option value="">Keep {table.columns.find(c => c.name === column.originalName)?.dataType}</option>}
            {DATABASE_COLUMN_TYPES.map(type => <option key={type}>{type}</option>)}
          </select>
          <label><input type="checkbox" checked={column.required} onChange={event => update(i, { required: event.target.checked })}/> Required</label>
          {!column.originalName && <button type="button" onClick={() => setColumns(current => current.filter((_, n) => n !== i))}>Remove</button>}
        </div>)}
        <button type="button" onClick={() => setColumns(current => [...current, { name: `column_${current.length + 1}`, type: "TEXT", required: false }])}>Add column</button>
      </article>}
      {!table && <p>No existing tables are available.</p>}
    </div>
    <aside className="database-studio-ddl-preview"><strong>Generated PostgreSQL DDL</strong><pre>{preview.sql || preview.error || "No changes yet."}</pre>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="is-primary" disabled={!preview.sql || busy} onClick={async () => {
        setBusy(true); setError("");
        try { await onApply(preview.sql); onBack(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not apply changes."); } finally { setBusy(false); }
      }}>Apply changes</button>
    </aside>
  </div>;
}
