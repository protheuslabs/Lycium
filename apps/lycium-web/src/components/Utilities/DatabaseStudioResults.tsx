import type { Dispatch, FormEvent, SetStateAction } from "react";
import { AlertCircle, Check, Clock3, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { formatDatabaseValue, type DatabaseExecution, type DatabaseResultSet, type DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import type { DatabaseQueryTab } from "../../runtime/databaseProjectRepository";
import type { RowDialogState } from "./DatabaseStudioRowDialog";
import { rowsToCsv } from "./sqlScratchpadModel";

export function DatabaseStudioResults({
  activeResultIsTable, activeTable, activeTableCanEdit, activeQuery, execution, resultIndex, setResultIndex,
  visibleResult, setRowDialog, tableFilterColumn, setTableFilterColumn, tableFilterValue, setTableFilterValue,
  filterTableRows, clearTableFilter, busy, queryError, deleteTableRow,
}: {
  activeResultIsTable: boolean;
  activeTable: DatabaseSchemaSnapshot["tables"][number] | null;
  activeTableCanEdit: boolean;
  activeQuery: DatabaseQueryTab | null;
  execution: DatabaseExecution | null;
  resultIndex: number;
  setResultIndex: Dispatch<SetStateAction<number>>;
  visibleResult: DatabaseResultSet | null;
  setRowDialog: Dispatch<SetStateAction<RowDialogState | null>>;
  tableFilterColumn: string;
  setTableFilterColumn: Dispatch<SetStateAction<string>>;
  tableFilterValue: string;
  setTableFilterValue: Dispatch<SetStateAction<string>>;
  filterTableRows: (event: FormEvent<HTMLFormElement>) => void;
  clearTableFilter: () => void;
  busy: boolean;
  queryError: string;
  deleteTableRow: (row: Record<string, unknown>) => void;
}) {
  const downloadCsv = (result: DatabaseResultSet) => {
    const csv = rowsToCsv(result.columns.map((column) => column.name), result.rows);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "database-query-results.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return <section className="database-studio-results" aria-label="Query results">
    <div className="database-studio-results-heading">
      <div><strong>Results</strong>{execution && <span><Clock3 size={12}/> {execution.durationMs} ms</span>}</div>
      <div className="database-studio-result-actions">
        {activeResultIsTable && activeTableCanEdit && <button type="button" onClick={() => setRowDialog({ mode: "insert" })}><Plus size={12}/> Add row</button>}
        {activeQuery?.tableRef && activeResultIsTable && !activeTableCanEdit && <span title="A primary key is required for safe row updates and deletes.">Read only · no primary key</span>}
        {execution && execution.results.length > 1 && execution.results.map((result, index) => <button type="button" key={`${result.command}-${index}`} aria-pressed={resultIndex === index} onClick={() => setResultIndex(index)}>{result.command} {index + 1}</button>)}
        {visibleResult && visibleResult.columns.length > 0 && <button type="button" onClick={() => downloadCsv(visibleResult)}><Download size={13}/> CSV</button>}
      </div>
    </div>
    {activeResultIsTable && activeTable && <form className="database-studio-table-filter" onSubmit={filterTableRows}>
      <label htmlFor="database-studio-filter-column">Filter rows</label>
      <select id="database-studio-filter-column" aria-label="Filter column" value={tableFilterColumn || activeTable.columns[0]?.name || ""} onChange={(event) => setTableFilterColumn(event.target.value)}>
        {activeTable.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
      </select>
      <input aria-label="Filter table rows" value={tableFilterValue} onChange={(event) => setTableFilterValue(event.target.value)} placeholder="Contains…"/>
      <button type="submit" disabled={!tableFilterValue.trim() || busy}>Filter</button>
      {activeQuery?.tableFilter && <button type="button" onClick={clearTableFilter} disabled={busy}>Clear</button>}
    </form>}
    {queryError ? <div className="database-studio-query-error" role="alert"><AlertCircle size={15}/><pre>{queryError}</pre></div>
      : visibleResult && visibleResult.columns.length > 0 ? <>
        {visibleResult.truncated && <div className="database-studio-limit-notice">Showing the first {visibleResult.rows.length} rows{visibleResult.totalRowsExact ? ` of ${visibleResult.totalRows}` : "; additional rows exist"}. Add an explicit LIMIT for a precise row count.</div>}
        <div className="database-studio-results-grid"><table>
          <thead><tr><th className="database-studio-row-number">#</th>{visibleResult.columns.map((column) => <th key={column.name}><span>{column.name}</span><small>{column.type}</small></th>)}{activeTableCanEdit && <th>Actions</th>}</tr></thead>
          <tbody>{visibleResult.rows.map((row, rowIndex) => <tr key={rowIndex}><td className="database-studio-row-number">{rowIndex + 1}</td>{visibleResult.columns.map((column) => <td key={column.name} title={formatDatabaseValue(row[column.name])}>{row[column.name] === null ? <span className="database-studio-null">NULL</span> : formatDatabaseValue(row[column.name])}</td>)}{activeTableCanEdit && <td className="database-studio-row-actions"><button type="button" aria-label={`Edit row ${rowIndex + 1}`} title="Edit row" onClick={() => setRowDialog({ mode: "update", row })}><Pencil size={13}/></button><button type="button" aria-label={`Delete row ${rowIndex + 1}`} title="Delete row" onClick={() => void deleteTableRow(row)}><Trash2 size={13}/></button></td>}</tr>)}</tbody>
        </table></div>
        <div className="database-studio-results-footer">{visibleResult.totalRows} row(s) returned{visibleResult.affectedRows ? ` · ${visibleResult.affectedRows} row(s) changed` : ""}{visibleResult.truncated ? " · result truncated" : ""}</div>
      </> : execution ? <div className="database-studio-command-result"><Check size={16}/><div><strong>{visibleResult?.command ?? "Script"} completed</strong><span>{visibleResult?.affectedRows ? `${visibleResult.affectedRows} row(s) affected · ` : ""}{execution.durationMs} ms</span></div></div>
        : <div className="database-studio-results-empty">Run a query to see real PostgreSQL results here.</div>}
  </section>;
}
