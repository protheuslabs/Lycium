"use client";

import dynamic from "next/dynamic";
import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Columns3,
  Database,
  Download,
  Eye,
  KeyRound,
  LoaderCircle,
  Network,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { rowsToCsv } from "./sqlScratchpadModel";
import {
  createDatabaseProject,
  deleteDatabaseProject,
  listDatabaseProjects,
  markDatabaseProjectOpened,
  saveDatabaseProject,
  type DatabaseProject,
  type DatabaseQueryTab,
} from "../../runtime/databaseProjectRepository";
import {
  formatDatabaseValue,
  type DatabaseExecution,
  type DatabaseResultSet,
  type DatabaseRuntimeSession,
  type DatabaseSchemaSnapshot,
  type DatabaseColumnInfo,
} from "../../runtime/databaseRuntime";
import { closePGliteDatabaseProject, exportPGliteDatabaseProject, openPGliteDatabaseProject } from "../../runtime/pgliteDatabaseClient";
import {
  buildCreateTableSql,
  buildDeleteRowSql,
  buildTableFilterSql,
  buildInsertRowSql,
  buildSqlCompletionSchema,
  buildTableSelectSql,
  buildUpdateRowSql,
  databaseValueFromInput,
} from "./databaseStudioModel";
import { DatabaseSchemaDesigner } from "./DatabaseSchemaDesigner";
import "./databaseStudio.css";

const SqlEditor = dynamic(
  () => import("./DatabaseStudioSqlEditor").then((module) => module.DatabaseStudioSqlEditor),
  { ssr: false, loading: () => <div className="database-studio-editor-loading">Loading PostgreSQL editor…</div> },
);
const SchemaDiagram = dynamic(
  () => import("./DatabaseSchemaDiagram").then((module) => module.DatabaseSchemaDiagram),
  { ssr: false, loading: () => <div className="database-studio-engine-loading">Loading relationship diagram…</div> },
);

const EMPTY_SCHEMA: DatabaseSchemaSnapshot = { schemas: [], tables: [] };

type RowDialogState = { mode: "insert" | "update"; row?: Record<string, unknown> };

function DatabaseRowDialog({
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The database operation failed.";
}

function downloadCsv(result: DatabaseResultSet): void {
  const csv = rowsToCsv(result.columns.map((column) => column.name), result.rows);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "database-query-results.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function DatabaseStudioUtility() {
  const [projects, setProjects] = useState<DatabaseProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [session, setSession] = useState<DatabaseRuntimeSession | null>(null);
  const [schema, setSchema] = useState<DatabaseSchemaSnapshot>(EMPTY_SCHEMA);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [openingEngine, setOpeningEngine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [showDesigner, setShowDesigner] = useState(false);
  const [showDiagram, setShowDiagram] = useState(false);
  const [rowDialog, setRowDialog] = useState<RowDialogState | null>(null);
  const [projectName, setProjectName] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [tableFilterColumn, setTableFilterColumn] = useState("");
  const [tableFilterValue, setTableFilterValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [resultIndex, setResultIndex] = useState(0);
  const [execution, setExecution] = useState<DatabaseExecution | null>(null);
  const [runtimeError, setRuntimeError] = useState("");
  const [queryError, setQueryError] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [status, setStatus] = useState("Create a local PostgreSQL database to get started.");

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const projectIdToOpen = activeProject?.id ?? "";
  const activeQuery = activeProject?.queryTabs.find((tab) => tab.id === activeProject.activeQueryTabId)
    ?? activeProject?.queryTabs[0]
    ?? null;
  const completionSchema = useMemo(() => buildSqlCompletionSchema(schema), [schema]);
  const filteredTables = useMemo(() => {
    const normalized = projectSearch.trim().toLocaleLowerCase();
    return schema.tables.filter((table) => {
      if (!normalized) return true;
      return `${table.schema}.${table.name} ${table.columns.map((column) => column.name).join(" ")}`
        .toLocaleLowerCase().includes(normalized);
    });
  }, [projectSearch, schema.tables]);
  const visibleResult = execution?.results[resultIndex] ?? null;
  const activeTable = activeQuery?.tableRef
    ? schema.tables.find((table) => table.schema === activeQuery.tableRef?.schema && table.name === activeQuery.tableRef?.table)
    : null;
  const primaryKeyColumns = activeTable?.columns.filter((column) => column.primaryKey) ?? [];
  const activeResultIsTable = Boolean(activeTable && activeTable.kind === "table" && visibleResult
    && visibleResult.columns.length === activeTable.columns.length
    && visibleResult.columns.every((column, index) => column.name === activeTable.columns[index]?.name));
  const activeTableCanEdit = Boolean(activeResultIsTable && primaryKeyColumns.length > 0);

  useEffect(() => {
    const compactLayout = window.matchMedia("(max-width: 640px)");
    const syncExplorer = () => setSidebarOpen(!compactLayout.matches);
    syncExplorer();
    compactLayout.addEventListener("change", syncExplorer);
    return () => compactLayout.removeEventListener("change", syncExplorer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listDatabaseProjects().then((savedProjects) => {
      if (cancelled) return;
      setProjects(savedProjects);
      setActiveProjectId(savedProjects[0]?.id ?? "");
    }).catch((error: unknown) => {
      if (!cancelled) setRuntimeError(errorMessage(error));
    }).finally(() => {
      if (!cancelled) setLoadingProjects(false);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!projectIdToOpen) {
      setSession(null);
      setSchema(EMPTY_SCHEMA);
      return;
    }

    let cancelled = false;
    setOpeningEngine(true);
    setRuntimeError("");
    setSession(null);
    setSchema(EMPTY_SCHEMA);
    setExecution(null);
    setRowDialog(null);

    void openPGliteDatabaseProject(projectIdToOpen).then(async (databaseSession) => {
      const nextSchema = await databaseSession.inspectSchema();
      if (cancelled) return;
      setSession(databaseSession);
      setSchema(nextSchema);
      setStatus("PostgreSQL is ready. Changes are stored in this browser.");
    }).catch((error: unknown) => {
      if (!cancelled) setRuntimeError(errorMessage(error));
    }).finally(() => {
      if (!cancelled) setOpeningEngine(false);
    });

    return () => { cancelled = true; };
  }, [projectIdToOpen]);

  useEffect(() => {
    if (!activeProject) return;
    const projectToSave = activeProject;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      void saveDatabaseProject(projectToSave).then(() => {
        setSaveState("saved");
      }).catch(() => {
        setSaveState("error");
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeProject]);

  const updateActiveProject = useCallback((update: (project: DatabaseProject) => DatabaseProject) => {
    if (!activeProjectId) return;
    setProjects((current) => current.map((project) => project.id === activeProjectId ? update(project) : project));
  }, [activeProjectId]);

  const patchActiveTab = useCallback((update: (tab: DatabaseQueryTab) => DatabaseQueryTab) => {
    updateActiveProject((project) => ({
      ...project,
      queryTabs: project.queryTabs.map((tab) => tab.id === project.activeQueryTabId ? update(tab) : tab),
    }));
  }, [updateActiveProject]);

  const createProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRuntimeError("");
    try {
      const project = await createDatabaseProject(projectName);
      setProjects((current) => [project, ...current]);
      setActiveProjectId(project.id);
      setProjectName("");
      setCreateOpen(false);
    } catch (error) {
      setRuntimeError(errorMessage(error));
    }
  };

  const restoreBackup = async (file: File | undefined) => {
    if (!file) return;
    setBackupBusy(true);
    setRuntimeError("");
    let restoredProject: DatabaseProject | null = null;
    try {
      restoredProject = await createDatabaseProject(file.name.replace(/\.(?:tar\.)?gz$/i, "") || "Restored database");
      const restoredSession = await openPGliteDatabaseProject(restoredProject.id, file);
      await restoredSession.inspectSchema();
      setProjects((current) => [restoredProject!, ...current]);
      setActiveProjectId(restoredProject.id);
      setStatus(`Restored ${file.name} into a new local PostgreSQL database.`);
    } catch (error) {
      if (restoredProject) {
        await closePGliteDatabaseProject(restoredProject.id).catch(() => undefined);
        await deleteDatabaseProject(restoredProject.id).catch(() => undefined);
      }
      setRuntimeError(errorMessage(error));
    } finally {
      setBackupBusy(false);
    }
  };

  const exportBackup = async () => {
    if (!activeProject) return;
    setBackupBusy(true);
    setRuntimeError("");
    try {
      const backup = await exportPGliteDatabaseProject(activeProject.id);
      const url = URL.createObjectURL(backup);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${activeProject.name.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lycium-database"}.tar.gz`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setStatus("Portable PostgreSQL backup downloaded.");
    } catch (error) {
      setRuntimeError(errorMessage(error));
    } finally {
      setBackupBusy(false);
    }
  };

  const selectProject = async (projectId: string) => {
    const project = projects.find((entry) => entry.id === projectId);
    if (!project) return;
    setActiveProjectId(projectId);
    try {
      const opened = await markDatabaseProjectOpened(project);
      setProjects((current) => current.map((entry) => entry.id === opened.id ? opened : entry));
    } catch (error) {
      setRuntimeError(errorMessage(error));
    }
  };

  const addQueryTab = (name = `Query ${((activeProject?.queryTabs.length ?? 0) + 1)}.sql`, sql = "SELECT version();", tableRef?: DatabaseQueryTab["tableRef"]) => {
    const tab: DatabaseQueryTab = { id: crypto.randomUUID(), name, sql, ...(tableRef ? { tableRef } : {}) };
    updateActiveProject((project) => ({
      ...project,
      queryTabs: [...project.queryTabs, tab],
      activeQueryTabId: tab.id,
    }));
    setExecution(null);
    setQueryError("");
  };

  const closeQueryTab = (tabId: string) => {
    if (!activeProject || activeProject.queryTabs.length <= 1) return;
    const remaining = activeProject.queryTabs.filter((tab) => tab.id !== tabId);
    updateActiveProject((project) => ({
      ...project,
      queryTabs: remaining,
      activeQueryTabId: project.activeQueryTabId === tabId ? remaining[0]!.id : project.activeQueryTabId,
    }));
  };

  const runQuery = async (sql: string, parameters?: readonly unknown[]) => {
    if (!session) {
      setQueryError("Wait for the selected database to finish opening.");
      return;
    }
    setBusy(true);
    setQueryError("");
    setExecution(null);
    setStatus("Running against PostgreSQL in this browser…");
    try {
      const inheritedParameters = activeQuery?.sql === sql && activeQuery.tableFilter
        ? [activeQuery.tableFilter.value]
        : undefined;
      const result = await session.execute(sql, { maxRows: 500, parameters: parameters ?? inheritedParameters });
      setExecution(result);
      setResultIndex(Math.max(0, result.results.length - 1));
      const lastResult = result.results.at(-1);
      const count = lastResult?.totalRows ?? 0;
      setStatus(`${lastResult?.command ?? "Script"} completed in ${result.durationMs} ms · ${count} row(s).`);
      setSchema(await session.inspectSchema());
    } catch (error) {
      setQueryError(errorMessage(error));
      setStatus("Query failed. The message below came from the PostgreSQL engine.");
    } finally {
      setBusy(false);
    }
  };

  const refreshSchema = async () => {
    if (!session) return;
    try {
      setSchema(await session.inspectSchema());
      setStatus("Database explorer refreshed from PostgreSQL metadata.");
    } catch (error) {
      setRuntimeError(errorMessage(error));
    }
  };

  const filterTableRows = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeTable || !tableFilterColumn || !tableFilterValue.trim()) return;
    const sql = buildTableFilterSql(activeTable.schema, activeTable.name, tableFilterColumn);
    patchActiveTab((tab) => ({ ...tab, sql, tableRef: { schema: activeTable.schema, table: activeTable.name }, tableFilter: { column: tableFilterColumn, value: tableFilterValue } }));
    await runQuery(sql, [tableFilterValue]);
  };

  const clearTableFilter = async () => {
    if (!activeTable) return;
    const sql = buildTableSelectSql(activeTable.schema, activeTable.name);
    patchActiveTab((tab) => {
      const { tableFilter: _tableFilter, ...unfilteredTab } = tab;
      return { ...unfilteredTab, sql, tableRef: { schema: activeTable.schema, table: activeTable.name } };
    });
    setTableFilterValue("");
    await runQuery(sql);
  };

  const saveNow = async () => {
    if (!activeProject) return;
    setSaveState("saving");
    try {
      await saveDatabaseProject(activeProject);
      setSaveState("saved");
      setStatus("Project and SQL tabs saved in this browser.");
    } catch (error) {
      setSaveState("error");
      setRuntimeError(errorMessage(error));
    }
  };

  const applySchema = async (ddl: string) => {
    if (!session) throw new Error("Open a database before applying a schema.");
    try {
      const result = await session.execute(`BEGIN;\n${ddl}\nCOMMIT;`);
      setExecution(result);
      setResultIndex(Math.max(0, result.results.length - 1));
      setSchema(await session.inspectSchema());
      setStatus("Schema changes were applied by PostgreSQL.");
    } catch (error) {
      try { await session.execute("ROLLBACK;"); } catch { /* PostgreSQL may already have ended the transaction. */ }
      throw error;
    }
  };

  const saveTableRow = async (draft: Record<string, string>) => {
    if (!session || !activeTable || !rowDialog) throw new Error("Select a table before editing rows.");
    const keys = primaryKeyColumns.map((column) => column.name);
    if (rowDialog.mode === "update" && keys.length === 0) throw new Error("This table has no primary key, so rows cannot be safely updated.");
    if (rowDialog.mode === "insert") {
      const columns = activeTable.columns.filter((column) => !column.identity && !column.defaultExpression);
      const values = columns.map((column) => databaseValueFromInput(draft[column.name] ?? "", column.dataType));
      await session.execute(buildInsertRowSql(activeTable.schema, activeTable.name, columns.map((column) => column.name)), { parameters: values });
    } else {
      const editableColumns = activeTable.columns.filter((column) => !column.primaryKey);
      if (!editableColumns.length) throw new Error("This table has no editable non-key columns.");
      const values = editableColumns.map((column) => databaseValueFromInput(draft[column.name] ?? "", column.dataType));
      const keyValues = primaryKeyColumns.map((column) => rowDialog.row?.[column.name]);
      if (keyValues.some((value) => value === null || value === undefined)) throw new Error("A primary key value is missing from this row.");
      await session.execute(buildUpdateRowSql(activeTable.schema, activeTable.name, editableColumns.map((column) => column.name), keys), { parameters: [...values, ...keyValues] });
    }
    setRowDialog(null);
    setStatus(`Changes saved to ${activeTable.schema}.${activeTable.name}.`);
    await runQuery(activeQuery?.sql ?? "");
  };

  const deleteTableRow = async (row: Record<string, unknown>) => {
    if (!session || !activeTable || !primaryKeyColumns.length) return;
    const confirmed = window.confirm(`Delete this row from ${activeTable.name}?`);
    if (!confirmed) return;
    try {
      await session.execute(buildDeleteRowSql(activeTable.schema, activeTable.name, primaryKeyColumns.map((column) => column.name)), {
        parameters: primaryKeyColumns.map((column) => row[column.name]),
      });
      setStatus(`Row deleted from ${activeTable.name}.`);
      await runQuery(activeQuery?.sql ?? "");
    } catch (error) {
      setQueryError(errorMessage(error));
    }
  };

  if (loadingProjects) {
    return <div className="database-studio-loading" role="status"><LoaderCircle size={18} className="is-spinning"/> Loading local database projects…</div>;
  }

  return (
    <section className="database-studio-app" aria-label="Database Studio">
      <div className="database-studio-toolbar">
        <div className="database-studio-project-picker">
          <Database size={16} aria-hidden="true"/>
          {activeProject ? (
            <select aria-label="Database project" value={activeProject.id} onChange={(event) => void selectProject(event.target.value)}>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          ) : <strong>Database Studio</strong>}
          {activeProject && <span className="database-studio-engine-pill">PostgreSQL</span>}
        </div>

        <div className="database-studio-actions">
          <button type="button" onClick={() => setCreateOpen((open) => !open)}><Plus size={15}/> New database</button>
          <button type="button" disabled={!activeProject || backupBusy} onClick={() => void exportBackup()}><Download size={15}/> Backup</button>
          <label className="database-studio-file-action"><Upload size={15}/> Restore backup<input type="file" accept=".gz,.tar.gz,application/gzip" hidden disabled={backupBusy} onChange={(event) => { void restoreBackup(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
          <button type="button" onClick={() => addQueryTab()} disabled={!activeProject}><Plus size={15}/> New query</button>
          <button type="button" onClick={() => addQueryTab("New table.sql", buildCreateTableSql())} disabled={!session}><Table2 size={15}/> New table</button>
          <button type="button" onClick={() => setShowDesigner(true)} disabled={!session}><Columns3 size={15}/> Design schema</button>
          <button type="button" onClick={() => setShowDiagram((show) => !show)} disabled={!session}><Network size={15}/> {showDiagram ? "SQL workspace" : "ER diagram"}</button>
          <button type="button" onClick={() => void saveNow()} disabled={!activeProject}><Save size={15}/> Save</button>
          <button type="button" className="is-primary" onClick={() => void runQuery(activeQuery?.sql ?? "")} disabled={!session || busy}>
            {busy ? <LoaderCircle size={15} className="is-spinning"/> : <Play size={15}/>} Run
          </button>
        </div>
      </div>

      {createOpen && (
        <form className="database-studio-create-form" onSubmit={(event) => void createProject(event)}>
          <label htmlFor="database-project-name">New local PostgreSQL database</label>
          <input id="database-project-name" autoFocus maxLength={80} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Biology lab data"/>
          <button type="submit" className="is-primary"><Plus size={14}/> Create database</button>
          <button type="button" aria-label="Cancel database creation" onClick={() => { setCreateOpen(false); setProjectName(""); }}><X size={15}/></button>
        </form>
      )}

      {runtimeError && <div className="database-studio-alert" role="alert"><AlertCircle size={16}/><span>{runtimeError}</span>{activeProject && <button type="button" onClick={() => void refreshSchema()}><RefreshCw size={13}/> Retry metadata</button>}</div>}

      {!activeProject ? (
        <div className="database-studio-empty-state">
          <div className="database-studio-empty-icon"><Database size={28}/></div>
          <h2>Create your first local database</h2>
          <p>Each project gets an isolated PostgreSQL database stored in this browser. No server or sample records are required.</p>
          <button type="button" className="is-primary" onClick={() => setCreateOpen(true)}><Plus size={16}/> Create database</button>
          <small>Local browser storage can be cleared by browser settings. Download periodic backups to keep a copy.</small>
        </div>
      ) : (
        <div className={`database-studio-workspace${sidebarOpen ? "" : " is-sidebar-collapsed"}`}>
          <aside className="database-studio-explorer" aria-label="Database explorer">
            <div className="database-studio-pane-heading">
              <div><strong>Database Explorer</strong><span>{schema.tables.length} objects · {schema.schemas.length} schemas</span></div>
              <div className="database-studio-explorer-actions">
                <button type="button" className="database-studio-mobile-close" aria-label="Close database explorer" onClick={() => setSidebarOpen(false)}><ChevronLeft size={15}/></button>
                <button type="button" aria-label="Refresh database explorer" title="Refresh" onClick={() => void refreshSchema()} disabled={!session}><RefreshCw size={14}/></button>
              </div>
            </div>
            <label className="database-studio-explorer-search"><Search size={14}/><input aria-label="Search database objects" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Filter objects"/></label>
            <div className="database-studio-object-tree">
              {openingEngine && <div className="database-studio-tree-state"><LoaderCircle size={14} className="is-spinning"/> Opening PostgreSQL…</div>}
              {!openingEngine && schema.tables.length === 0 && <div className="database-studio-tree-state">No tables or views yet. Use <strong>New table</strong> or run CREATE TABLE.</div>}
              {schema.schemas.map((schemaName) => {
                const tables = filteredTables.filter((table) => table.schema === schemaName);
                if (projectSearch && tables.length === 0) return null;
                return <details key={schemaName} open>
                  <summary><ChevronDown size={13}/><span>{schemaName}</span><small>{tables.length}</small></summary>
                  {tables.map((table) => <details className="database-studio-table-node" key={`${table.schema}.${table.name}`}>
                    <summary>
                      {table.kind === "view" ? <Eye size={14}/> : <Table2 size={14}/>}
                      <button type="button" aria-label={`Open data from ${table.schema}.${table.name}`} title={`Open data from ${table.schema}.${table.name}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); const sql = buildTableSelectSql(table.schema, table.name); setTableFilterColumn(table.columns[0]?.name ?? ""); setTableFilterValue(""); setExecution(null); addQueryTab(`${table.name}.sql`, sql, { schema: table.schema, table: table.name }); void runQuery(sql); }}>
                        {table.name}
                      </button>
                      <ChevronRight className="database-studio-node-chevron" size={13}/>
                    </summary>
                    <ul>
                      {table.columns.map((column) => <li key={column.name} title={`${column.dataType}${column.nullable ? " · nullable" : " · not null"}`}>
                        {column.primaryKey ? <KeyRound size={12} className="is-key"/> : column.foreignKey ? <KeyRound size={12} className="is-foreign-key"/> : <Columns3 size={12}/>}
                        <span>{column.name}</span><small>{column.dataType}</small>
                      </li>)}
                    </ul>
                  </details>)}
                </details>;
              })}
            </div>
          </aside>

          {showDiagram ? <main className="database-studio-main database-studio-diagram-main">
            <div className="database-studio-diagram-heading"><div><strong>Entity relationship diagram</strong><span>{schema.tables.length} table(s) · {schema.tables.reduce((count, table) => count + table.columns.filter((column) => column.reference).length, 0)} foreign key relationship(s)</span></div><button type="button" onClick={() => setShowDiagram(false)}>Return to SQL workspace</button></div>
            <SchemaDiagram snapshot={schema}/>
          </main> : <main className="database-studio-main">
            <div className="database-studio-tabs-bar">
              <button type="button" className="database-studio-sidebar-toggle" aria-label={sidebarOpen ? "Collapse database explorer" : "Expand database explorer"} onClick={() => setSidebarOpen((open) => !open)}><ChevronRight size={15}/></button>
              <div className="database-studio-query-tabs" role="tablist" aria-label="SQL query tabs">
                {activeProject.queryTabs.map((tab) => <div className={`database-studio-query-tab${activeProject.activeQueryTabId === tab.id ? " is-active" : ""}`} key={tab.id}>
                  <button type="button" role="tab" aria-selected={activeProject.activeQueryTabId === tab.id} onClick={() => { setExecution(null); updateActiveProject((project) => ({ ...project, activeQueryTabId: tab.id })); }}>{tab.name}</button>
                  {activeProject.queryTabs.length > 1 && <button type="button" aria-label={`Close ${tab.name}`} onClick={() => closeQueryTab(tab.id)}><X size={12}/></button>}
                </div>)}
              </div>
              <span className={`database-studio-save-state is-${saveState}`} role="status">{saveState === "saving" ? <LoaderCircle size={12} className="is-spinning"/> : saveState === "saved" ? <Check size={12}/> : <AlertCircle size={12}/>} {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved locally" : "Save failed"}</span>
            </div>

            {openingEngine && <div className="database-studio-engine-loading" role="status"><LoaderCircle size={18} className="is-spinning"/> Opening the persistent PostgreSQL project…</div>}
            {!openingEngine && runtimeError && <div className="database-studio-engine-error"><AlertCircle size={20}/><strong>Database could not be opened</strong><p>{runtimeError}</p><button type="button" onClick={() => { const id = activeProject.id; setActiveProjectId(""); window.setTimeout(() => setActiveProjectId(id), 0); }}>Retry opening project</button></div>}

            {session && activeQuery && <>
              <div className="database-studio-editor-toolbar"><span>PostgreSQL · SQL</span><div><kbd>⌘</kbd><kbd>Enter</kbd><small>run selection or script</small></div></div>
              <SqlEditor value={activeQuery.sql} schema={completionSchema} onChange={(value) => {
                setExecution(null);
                patchActiveTab((tab) => {
                  if (tab.sql === value) return tab;
                  const { tableFilter: _tableFilter, ...unfilteredTab } = tab;
                  return { ...unfilteredTab, sql: value };
                });
              }} onRun={(selectedSql) => void runQuery(selectedSql)}/>
              <section className="database-studio-results" aria-label="Query results">
                <div className="database-studio-results-heading">
                  <div><strong>Results</strong>{execution && <span><Clock3 size={12}/> {execution.durationMs} ms</span>}</div>
                  <div className="database-studio-result-actions">
                {activeResultIsTable && activeTableCanEdit && <button type="button" onClick={() => setRowDialog({ mode: "insert" })}><Plus size={12}/> Add row</button>}
                {activeQuery?.tableRef && activeResultIsTable && !activeTableCanEdit && <span title="A primary key is required for safe row updates and deletes.">Read only · no primary key</span>}
                {execution && execution.results.length > 1 && execution.results.map((result, index) => <button type="button" key={`${result.command}-${index}`} aria-pressed={resultIndex === index} onClick={() => setResultIndex(index)}>{result.command} {index + 1}</button>)}
                    {visibleResult && visibleResult.columns.length > 0 && <button type="button" onClick={() => downloadCsv(visibleResult)}><Download size={13}/> CSV</button>}
                  </div>
                </div>
                {activeResultIsTable && activeTable && <form className="database-studio-table-filter" onSubmit={(event) => void filterTableRows(event)}>
                  <label htmlFor="database-studio-filter-column">Filter rows</label>
                  <select id="database-studio-filter-column" aria-label="Filter column" value={tableFilterColumn || activeTable.columns[0]?.name || ""} onChange={(event) => setTableFilterColumn(event.target.value)}>
                    {activeTable.columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
                  </select>
                  <input aria-label="Filter table rows" value={tableFilterValue} onChange={(event) => setTableFilterValue(event.target.value)} placeholder="Contains…"/>
                  <button type="submit" disabled={!tableFilterValue.trim() || busy}>Filter</button>
                  {activeQuery?.tableFilter && <button type="button" onClick={() => void clearTableFilter()} disabled={busy}>Clear</button>}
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
              </section>
            </>}
          </main>}
        </div>
      )}

      {activeProject && <footer className="database-studio-statusbar"><span>{backupBusy ? "Preparing database backup…" : status}</span><span>{session?.engine.label ?? "PostgreSQL · PGlite"} · local to this browser</span></footer>}
      {showDesigner && session && <DatabaseSchemaDesigner currentSchema={schema} onApply={applySchema} onClose={() => setShowDesigner(false)}/>}
      {rowDialog && activeTable && <DatabaseRowDialog columns={activeTable.columns} primaryKeys={new Set(primaryKeyColumns.map((column) => column.name))} rowDialog={rowDialog} onClose={() => setRowDialog(null)} onSave={saveTableRow}/>}
    </section>
  );
}
