"use client";

import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Columns3, Eye, KeyRound, LoaderCircle, RefreshCw, Search, Table2 } from "lucide-react";
import type { DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";

type TableInfo = DatabaseSchemaSnapshot["tables"][number];
export function DatabaseStudioExplorer({ schema, filteredTables, projectSearch, setProjectSearch, openingEngine, sessionAvailable, onRefresh, onOpenTable, onClose }: {
  schema: DatabaseSchemaSnapshot;
  filteredTables: TableInfo[];
  projectSearch: string;
  setProjectSearch: Dispatch<SetStateAction<string>>;
  openingEngine: boolean;
  sessionAvailable: boolean;
  onRefresh: () => void;
  onOpenTable: (table: TableInfo) => void;
  onClose: () => void;
}) {
  return <aside className="database-studio-explorer" aria-label="Database explorer">
    <div className="database-studio-pane-heading">
      <div><strong>Database Explorer</strong><span>{schema.tables.length} objects · {schema.schemas.length} schemas</span></div>
      <div className="database-studio-explorer-actions">
        <button type="button" className="database-studio-mobile-close" aria-label="Close database explorer" onClick={onClose}><ChevronLeft size={15}/></button>
        <button type="button" aria-label="Refresh database explorer" title="Refresh" onClick={onRefresh} disabled={!sessionAvailable}><RefreshCw size={14}/></button>
      </div>
    </div>
    <label className="database-studio-explorer-search"><Search size={14}/><input aria-label="Search database objects" value={projectSearch} onChange={event => setProjectSearch(event.target.value)} placeholder="Filter objects"/></label>
    <div className="database-studio-object-tree">
      {openingEngine && <div className="database-studio-tree-state"><LoaderCircle size={14} className="is-spinning"/> Opening PostgreSQL…</div>}
      {!openingEngine && schema.tables.length === 0 && <div className="database-studio-tree-state">No tables or views yet. Use <strong>New table</strong> or run CREATE TABLE.</div>}
      {schema.schemas.map(schemaName => {
        const tables = filteredTables.filter(table => table.schema === schemaName);
        if (projectSearch && tables.length === 0) return null;
        return <details key={schemaName} open>
          <summary><ChevronDown size={13}/><span>{schemaName}</span><small>{tables.length}</small></summary>
          {tables.map(table => <details className="database-studio-table-node" key={`${table.schema}.${table.name}`}>
            <summary>
              {table.kind === "view" ? <Eye size={14}/> : <Table2 size={14}/>}
              <button type="button" aria-label={`Open data from ${table.schema}.${table.name}`} title={`Open data from ${table.schema}.${table.name}`} onClick={event => { event.preventDefault(); event.stopPropagation(); onOpenTable(table); }}>{table.name}</button>
              <ChevronRight className="database-studio-node-chevron" size={13}/>
            </summary>
            <ul>{table.columns.map(column => <li key={column.name} title={`${column.dataType}${column.nullable ? " · nullable" : " · not null"}`}>
              {column.primaryKey ? <KeyRound size={12} className="is-key"/> : column.foreignKey ? <KeyRound size={12} className="is-foreign-key"/> : <Columns3 size={12}/>}
              <span>{column.name}</span><small>{column.dataType}</small>
            </li>)}</ul>
          </details>)}
        </details>;
      })}
    </div>
  </aside>;
}
