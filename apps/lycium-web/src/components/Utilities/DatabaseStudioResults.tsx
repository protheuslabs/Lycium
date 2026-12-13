"use client";

import type { FormEvent } from "react";
import { AlertCircle, Check, Clock3, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { formatDatabaseValue, type DatabaseExecution, type DatabaseResultSet, type DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import type { DatabaseQueryTab } from "../../runtime/databaseProjectRepository";
import type { RowDialogState } from "./DatabaseRowDialog";

type TableInfo = DatabaseSchemaSnapshot["tables"][number];
export function DatabaseStudioResults({ execution, resultIndex, onResultIndex, visibleResult, activeResultIsTable, activeTable, activeTableCanEdit, activeQuery, onRowDialog, onDownloadCsv, tableFilterColumn, onTableFilterColumn, tableFilterValue, onTableFilterValue, onFilter, onClearFilter, busy, queryError, onDeleteRow }: {
  execution: DatabaseExecution | null;
  resultIndex: number;
  onResultIndex: (index: number) => void;
  visibleResult: DatabaseResultSet | null;
  activeResultIsTable: boolean;
  activeTable: TableInfo | null;
  activeTableCanEdit: boolean;
  activeQuery: DatabaseQueryTab | null;
  onRowDialog: (state: RowDialogState) => void;
  onDownloadCsv: (result: DatabaseResultSet) => void;
  tableFilterColumn: string;
  onTableFilterColumn: (column: string) => void;
  tableFilterValue: string;
  onTableFilterValue: (value: string) => void;
  onFilter: (event: FormEvent<HTMLFormElement>) => void;
  onClearFilter: () => void;
  busy: boolean;
  queryError: string;
  onDeleteRow: (row: Record<string, unknown>) => void;
}) {
  return <section className="database-studio-results" aria-label="Query results">
    <div className="database-studio-results-heading">
      <div><strong>Results</strong>{execution && <span><Clock3 size={12}/> {execution.durationMs} ms</span>}</div>
      <div className="database-studio-result-actions">
        {activeResultIsTable && activeTableCanEdit && <button type="button" onClick={() => onRowDialog({ mode: "insert" })}><Plus size={12}/> Add row</button>}
        {activeQuery?.tableRef && activeResultIsTable && !activeTableCanEdit && <span title="A primary key is required for safe row updates and deletes.">Read only · no primary key</span>}
        {execution && execution.results.length > 1 && execution.results.map((result, index) => <button type="button" key={`${result.command}-${index}`} aria-pressed={resultIndex === index} onClick={() => onResultIndex(index)}>{result.command} {index + 1}</button>)}
        {visibleResult && visibleResult.columns.length > 0 && <button type="button" onClick={() => onDownloadCsv(visibleResult)}><Download size={13}/> CSV</button>}
      </div>
    </div>
    {activeResultIsTable && activeTable && <form className="database-studio-table-filter" onSubmit={event => { event.preventDefault(); onFilter(event); }}>
      <label htmlFor="database-studio-filter-column">Filter rows</label>
      <select id="database-studio-filter-column" aria-label="Filter column" value={tableFilterColumn || activeTable.columns[0]?.name || ""} onChange={event => onTableFilterColumn(event.target.value)}>
        {activeTable.columns.map(column => <option key={column.name} value={column.name}>{column.name}</option>)}
      </select>
      <input aria-label="Filter table rows" value={tableFilterValue} onChange={event => onTableFilterValue(event.target.value)} placeholder="Contains…"/>
      <button type="submit" disabled={!tableFilterValue.trim() || busy}>Filter</button>
      {activeQuery?.tableFilter && <button type="button" onClick={onClearFilter} disabled={busy}>Clear</button>}
    </form>}
    {queryError ? <div className="database-studio-query-error" role="alert"><AlertCircle size={15}/><pre>{queryError}</pre></div>
      : visibleResult && visibleResult.columns.length > 0 ? <>
        {visibleResult.truncated && <div className="database-studio-limit-notice">Showing the first {visibleResult.rows.length} rows{visibleResult.totalRowsExact ? ` of ${visibleResult.totalRows}` : "; additional rows exist"}. Add an explicit LIMIT for a precise row count.</div>}
        <div className="database-studio-results-grid"><table>
          <thead><tr><th className="database-studio-row-number">#</th>{visibleResult.columns.map(column => <th key={column.name}><span>{column.name}</span><small>{column.type}</small></th>)}{activeTableCanEdit && <th>Actions</th>}</tr></thead>
          <tbody>{visibleResult.rows.map((row, rowIndex) => <tr key={rowIndex}><td className="database-studio-row-number">{rowIndex + 1}</td>{visibleResult.columns.map(column => <td key={column.name} title={formatDatabaseValue(row[column.name])}>{row[column.name] === null ? <span className="database-studio-null">NULL</span> : formatDatabaseValue(row[column.name])}</td>)}{activeTableCanEdit && <td className="database-studio-row-actions"><button type="button" aria-label={`Edit row ${rowIndex + 1}`} title="Edit row" onClick={() => onRowDialog({ mode: "update", row })}><Pencil size={13}/></button><button type="button" aria-label={`Delete row ${rowIndex + 1}`} title="Delete row" onClick={() => onDeleteRow(row)}><Trash2 size={13}/></button></td>}</tr>)}</tbody>
        </table></div>
        <div className="database-studio-results-footer">{visibleResult.totalRows} row(s) returned{visibleResult.affectedRows ? ` · ${visibleResult.affectedRows} row(s) changed` : ""}{visibleResult.truncated ? " · result truncated" : ""}</div>
      </> : execution ? <div className="database-studio-command-result"><Check size={16}/><div><strong>{visibleResult?.command ?? "Script"} completed</strong><span>{visibleResult?.affectedRows ? `${visibleResult.affectedRows} row(s) affected · ` : ""}{execution.durationMs} ms</span></div></div>
        : <div className="database-studio-results-empty">Run a query to see real PostgreSQL results here.</div>}
  </section>;
}
