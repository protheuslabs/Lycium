"use client";

import { useMemo, useState } from "react";
import { DatabaseTableAlterDesigner } from "./DatabaseTableAlterDesigner";
import { AlertCircle, ArrowDownUp, Plus, Trash2, X } from "lucide-react";
import type { DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import {
  DATABASE_COLUMN_TYPES,
  buildSchemaDesignerDdl,
  type DatabaseColumnType,
  type SchemaDesignerColumn,
  type SchemaDesignerTable,
} from "./databaseStudioModel";

type Props = {
  currentSchema: DatabaseSchemaSnapshot;
  onApply: (ddl: string) => Promise<void>;
  onClose: () => void;
};

function newId(): string { return crypto.randomUUID(); }

function initialTable(): SchemaDesignerTable {
  return {
    id: newId(),
    name: "students",
    columns: [
      { id: newId(), name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
      { id: newId(), name: "name", type: "TEXT", primaryKey: false, required: true, identity: false },
    ],
  };
}

function initialColumn(index: number): SchemaDesignerColumn {
  return { id: newId(), name: `column_${index}`, type: "TEXT", primaryKey: false, required: false, identity: false };
}

export function DatabaseSchemaDesigner({ currentSchema, onApply, onClose }: Props) {
  const [altering, setAltering] = useState(false);
  const [tables, setTables] = useState<SchemaDesignerTable[]>([initialTable()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = useMemo(() => {
    try { return { ddl: buildSchemaDesignerDdl(tables, currentSchema), error: "" }; }
    catch (reason) { return { ddl: "", error: reason instanceof Error ? reason.message : "Review the schema definition." }; }
  }, [tables, currentSchema]);

  const updateTable = (tableId: string, update: (table: SchemaDesignerTable) => SchemaDesignerTable) => {
    setTables((current) => current.map((table) => table.id === tableId ? update(table) : table));
  };

  const addTable = () => {
    const number = tables.length + 1;
    setTables((current) => [...current, {
      id: newId(),
      name: `table_${number}`,
      columns: [{ ...initialColumn(1), name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true }],
    }]);
  };

  const apply = async () => {
    if (!preview.ddl) { setError(preview.error); return; }
    setBusy(true);
    setError("");
    try { await onApply(preview.ddl); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The schema could not be applied."); }
    finally { setBusy(false); }
  };

  return (
    <div className="database-studio-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="database-studio-schema-designer" role="dialog" aria-modal="true" aria-labelledby="database-schema-title">
        <header><div><strong id="database-schema-title">Visual schema designer</strong><small>Design related tables, primary keys, and foreign keys before applying SQL.</small></div><button type="button" aria-label="Close schema designer" onClick={onClose}><X size={17}/></button></header>
        {altering ? <DatabaseTableAlterDesigner schema={currentSchema} onApply={onApply} onBack={() => setAltering(false)}/> : <><div className="database-studio-designer-layout">
          <div className="database-studio-designer-tables">
            <div className="database-studio-designer-heading"><strong>New tables</strong><button type="button" onClick={() => setAltering(true)}>Alter existing table</button><button type="button" onClick={addTable}><Plus size={14}/> Add table</button></div>
            {tables.map((table, tableIndex) => <article className="database-studio-designer-table" key={table.id}>
              <div className="database-studio-designer-table-title"><label>Table name<input aria-label={`Table ${tableIndex + 1} name`} value={table.name} onChange={(event) => updateTable(table.id, (current) => ({ ...current, name: event.target.value }))}/></label><button type="button" aria-label={`Remove ${table.name}`} disabled={tables.length === 1} onClick={() => setTables((current) => current.filter((entry) => entry.id !== table.id))}><Trash2 size={14}/></button></div>
              <div className="database-studio-designer-columns">
                {table.columns.map((column, columnIndex) => <div className="database-studio-designer-column" key={column.id}>
                  <input aria-label={`${table.name} column ${columnIndex + 1} name`} value={column.name} onChange={(event) => updateTable(table.id, (current) => ({ ...current, columns: current.columns.map((item) => item.id === column.id ? { ...item, name: event.target.value } : item) }))}/>
                  <select aria-label={`${table.name}.${column.name} type`} value={column.type} onChange={(event) => updateTable(table.id, (current) => ({ ...current, columns: current.columns.map((item) => item.id === column.id ? { ...item, type: event.target.value as DatabaseColumnType, identity: item.primaryKey && ["BIGINT", "INTEGER"].includes(event.target.value) } : item) }))}>
                    {DATABASE_COLUMN_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                  <label title="Primary key"><input type="checkbox" checked={column.primaryKey} onChange={(event) => updateTable(table.id, (current) => ({ ...current, columns: current.columns.map((item) => item.id === column.id ? { ...item, primaryKey: event.target.checked, identity: event.target.checked && ["BIGINT", "INTEGER"].includes(item.type) } : item) }))}/> PK</label>
                  <label title="Not null"><input type="checkbox" checked={column.required} onChange={(event) => updateTable(table.id, (current) => ({ ...current, columns: current.columns.map((item) => item.id === column.id ? { ...item, required: event.target.checked } : item) }))}/> NN</label>
                  <select aria-label={`${table.name}.${column.name} references`} value={column.reference ? JSON.stringify({ schema: column.reference.schema ?? "public", table: column.reference.table, column: column.reference.column }) : ""} onChange={(event) => {
                    const reference = event.target.value ? JSON.parse(event.target.value) as { schema: string; table: string; column: string; group?: string } : undefined;
                    updateTable(table.id, (current) => ({ ...current, columns: current.columns.map((item) => item.id === column.id ? { ...item, reference } : item) }));
                  }}>
                    <option value="">No relationship</option>
                    {tables.filter((target) => target.id !== table.id).flatMap((target) => target.columns.filter((item) => item.primaryKey).map((item) => {
                      const reference = { schema: "public", table: target.name, column: item.name };
                      return <option key={`${target.name}.${item.name}`} value={JSON.stringify(reference)}>→ {target.name}.{item.name}</option>;
                    }))}
                    {currentSchema.tables.flatMap((target) => target.columns.filter((item) => item.primaryKey).map((item) => {
                      const reference = { schema: target.schema, table: target.name, column: item.name };
                      return <option key={`existing:${target.schema}.${target.name}.${item.name}`} value={JSON.stringify(reference)}>→ existing {target.schema}.{target.name}.{item.name}</option>;
                    }))}
                  </select>
                  {column.reference && <input aria-label={`${table.name}.${column.name} relationship group`} placeholder="Relationship group" value={column.reference.group ?? ""} onChange={event => updateTable(table.id, current => ({ ...current, columns: current.columns.map(item => item.id === column.id && item.reference ? { ...item, reference: { ...item.reference, group: event.target.value } } : item) }))}/>}
                  <button type="button" aria-label={`Remove ${table.name}.${column.name}`} disabled={table.columns.length === 1} onClick={() => updateTable(table.id, (current) => ({ ...current, columns: current.columns.filter((item) => item.id !== column.id) }))}><X size={13}/></button>
                </div>)}
                <button type="button" className="database-studio-add-column" onClick={() => updateTable(table.id, (current) => ({ ...current, columns: [...current.columns, initialColumn(current.columns.length + 1)] }))}><Plus size={13}/> Add column</button>
              </div>
            </article>)}
          </div>
          <aside className="database-studio-ddl-preview"><div><ArrowDownUp size={14}/><strong>Generated PostgreSQL DDL</strong></div><pre>{preview.ddl || preview.error}</pre></aside>
        </div>
        {(error || preview.error) && <p className="database-studio-designer-error" role="alert"><AlertCircle size={14}/>{error || preview.error}</p>}
        <footer><span>{tables.length} table(s) · changes are previewed before execution</span><button type="button" onClick={onClose}>Cancel</button><button type="button" className="is-primary" disabled={busy || !preview.ddl} onClick={() => void apply()}>{busy ? "Applying…" : "Apply schema"}</button></footer></>}
      </section>
    </div>
  );
}
