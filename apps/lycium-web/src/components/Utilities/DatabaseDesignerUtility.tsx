"use client";

import { UtilityDownloadButton } from "./UtilityDownloadButton";

import React, { useState } from "react";

interface Column {
  id: string;
  name: string;
  type: string;
  pk: boolean;
  nullable: boolean;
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
    if (!colName.trim()) return;
    setColumns((prev) => [...prev, { id: crypto.randomUUID(), name: colName.trim(), type: colType, pk: false, nullable: true }]);
    setColName("");
  };

  const sql = `CREATE TABLE ${tableName || "table_name"} (\n${columns
    .map((c) => `  ${c.name} ${c.type}${c.pk ? " PRIMARY KEY" : ""}${!c.nullable && !c.pk ? " NOT NULL" : ""}`)
    .join(",\n")}\n);`;

  const copySql = async () => {
    await navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="utility-row-actions"><UtilityDownloadButton label="Download SQL" filename="create-table.sql" text={sql}/></div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-1 block text-xs text-slate-500">Table Name</label>
        <input
          type="text"
          value={tableName}
          onChange={(e) => setTableName(e.target.value)}
          className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
        />
      </div>

      <form onSubmit={addColumn} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Column name..."
          value={colName}
          onChange={(e) => setColName(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          value={colType}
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
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add Column
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Generated SQL</span>
          <button type="button" onClick={copySql} className="rounded border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700">
            {copied ? "Copied!" : "Copy SQL"}
          </button>
        </div>
        <pre className="overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs dark:bg-slate-950">{sql}</pre>
      </div>
    </div>
  );
}
