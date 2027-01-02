"use client";

import React, { useState } from "react";

export interface Column {
  id: string;
  name: string;
  type: string;
  pk: boolean;
  nullable: boolean;
}

export function validPostgresIdentifier(name: string): boolean {
  const trimmed = name.trim();
  return Boolean(trimmed) && !trimmed.includes("\0") && new TextEncoder().encode(trimmed).length <= 63;
}

export function buildTableSql(table: string, columns: Column[]): string {
  const quote = (name: string) => '"' + name.replace(/"/g, '""') + '"';
  const names = columns.map(c => c.name.trim());
  if (!validPostgresIdentifier(table) || !names.length || names.some(n => !validPostgresIdentifier(n)) || new Set(names).size !== names.length) return "";
  const primary = columns.filter(c => c.pk);
  const definitions = columns.map(c => `  ${quote(c.name.trim())} ${c.type}${!c.nullable || c.pk ? " NOT NULL" : ""}`);
  if (primary.length) definitions.push(`  PRIMARY KEY (${primary.map(c => quote(c.name.trim())).join(", ")})`);
  return `CREATE TABLE ${quote(table.trim())} (\n${definitions.join(",\n")}\n);`;
}

export function DatabaseDesignerUtility() {
  const [tableName, setTableName] = useState("users");
  const [columns, setColumns] = useState<Column[]>([
    { id: "1", name: "id", type: "UUID", pk: true, nullable: false },
    { id: "2", name: "email", type: "TEXT", pk: false, nullable: false },
    { id: "3", name: "created_at", type: "TIMESTAMPTZ", pk: false, nullable: false },
  ]);
  const [colName, setColName] = useState("");
  const [colType, setColType] = useState("TEXT");
  const [copied, setCopied] = useState(false);

  const addColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validPostgresIdentifier(colName) || columns.some(c => c.name.trim() === colName.trim())) return;
    setColumns((prev) => [...prev, { id: crypto.randomUUID(), name: colName.trim(), type: colType, pk: false, nullable: true }]);
    setColName("");
  };

  const sql = buildTableSql(tableName, columns);
  const updateColumn = (id: string, patch: Partial<Column>) => setColumns(current => current.map(c => c.id === id ? { ...c, ...patch } : c));
  const copySql = async () => {
    if (!sql) return;
    try { await navigator.clipboard.writeText(sql); } catch { setCopied(false); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadSql = () => {
    if (!sql) return;
    const stem = tableName.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "table";
    const url = URL.createObjectURL(new Blob([sql + "\n"], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = stem + ".sql"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label htmlFor="database-table-name" className="mb-1 block text-xs text-slate-500">Table Name (PostgreSQL)</label>
        <input
          id="database-table-name" type="text"
          value={tableName}
          onChange={(e) => setTableName(e.target.value)}
          className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
        />
      </div>

      <form onSubmit={addColumn} className="flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="New column name" placeholder="Column name..."
          value={colName}
          onChange={(e) => setColName(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          aria-label="New column type" value={colType}
          onChange={(e) => setColType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="TEXT">TEXT</option>
          <option value="INTEGER">INTEGER</option>
          <option value="BOOLEAN">BOOLEAN</option>
          <option value="UUID">UUID</option>
          <option value="TIMESTAMPTZ">TIMESTAMPTZ</option>
          <option value="JSONB">JSONB</option>
        </select>
        <button type="submit" disabled={!validPostgresIdentifier(colName) || columns.some(c => c.name.trim() === colName.trim())} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Column
        </button>
      </form>

      <section aria-label="Columns" className="space-y-2">
        {columns.map((column, index) => <div key={column.id} className="flex flex-wrap items-center gap-2 rounded border p-2">
          <input aria-label={`Column ${index + 1} name`} value={column.name} onChange={e => updateColumn(column.id, { name: e.target.value })} className="min-w-0 flex-1 rounded border p-1 font-mono"/>
          <select aria-label={`Column ${index + 1} type`} value={column.type} onChange={e => updateColumn(column.id, { type: e.target.value })}>{["TEXT","INTEGER","BOOLEAN","UUID","TIMESTAMPTZ","JSONB"].map(type => <option key={type}>{type}</option>)}</select>
          <label><input aria-label={`Column ${index + 1} primary key`} type="checkbox" checked={column.pk} onChange={e => updateColumn(column.id, { pk: e.target.checked })}/> PK</label>
          <label><input aria-label={`Column ${index + 1} nullable`} type="checkbox" checked={!column.pk && column.nullable} disabled={column.pk} onChange={e => updateColumn(column.id, { nullable: e.target.checked })}/> Nullable</label>
          <button type="button" aria-label={`Remove column ${index + 1}`} onClick={() => setColumns(current => current.filter(c => c.id !== column.id))}>Remove</button>
        </div>)}
      </section>
      {!sql && <p role="alert">Enter a table name and at least one uniquely named column. PostgreSQL identifiers must be at most 63 UTF-8 bytes.</p>}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Generated SQL</span>
          <button type="button" onClick={copySql} disabled={!sql} className="rounded border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700">
            {copied ? "Copied!" : "Copy SQL"}
          </button><button type="button" onClick={downloadSql} disabled={!sql} className="rounded border px-2.5 py-1 text-xs">Download SQL</button>
        </div>
        <pre className="overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs dark:bg-slate-950">{sql}</pre>
      </div>
    </div>
  );
}
