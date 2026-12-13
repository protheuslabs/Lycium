"use client";

import dynamic from "next/dynamic";
import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ChevronRight, LoaderCircle, RefreshCw, X } from "lucide-react";
import { rowsToCsv } from "./sqlScratchpadModel";
import { DatabaseRowDialog, type RowDialogState } from "./DatabaseRowDialog";
import { DatabaseStudioExplorer } from "./DatabaseStudioExplorer";
import { DatabaseStudioResults } from "./DatabaseStudioResults";
import { DatabaseStudioToolbar } from "./DatabaseStudioToolbar";
import { DatabaseStudioEmptyState } from "./DatabaseStudioEmptyState";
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
  type DatabaseExecution,
  type DatabaseResultSet,
  type DatabaseRuntimeSession,
  type DatabaseSchemaSnapshot,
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
      <DatabaseStudioToolbar
        activeProject={activeProject} projects={projects} onSelect={id => void selectProject(id)}
        backupBusy={backupBusy} onExport={() => void exportBackup()} onRestore={file => void restoreBackup(file)}
        onCreateQuery={() => addQueryTab()} onCreateTable={() => addQueryTab("New table.sql", buildCreateTableSql())}
        onDesign={() => setShowDesigner(true)} showDiagram={showDiagram} onToggleDiagram={() => setShowDiagram(show => !show)}
        onSave={() => void saveNow()} busy={busy} hasSession={Boolean(session)} onRun={() => void runQuery(activeQuery?.sql ?? "")}
        createOpen={createOpen} onToggleCreate={() => setCreateOpen(open => !open)} projectName={projectName}
        setProjectName={setProjectName} onCreateProject={event => void createProject(event)}
        onCancelCreate={() => { setCreateOpen(false); setProjectName(""); }}
      />

      {runtimeError && <div className="database-studio-alert" role="alert"><AlertCircle size={16}/><span>{runtimeError}</span>{activeProject && <button type="button" onClick={() => void refreshSchema()}><RefreshCw size={13}/> Retry metadata</button>}</div>}

      {!activeProject ? (
        <DatabaseStudioEmptyState onCreate={() => setCreateOpen(true)}/>
      ) : (
        <div className={`database-studio-workspace${sidebarOpen ? "" : " is-sidebar-collapsed"}`}>
          <DatabaseStudioExplorer
            schema={schema} filteredTables={filteredTables} projectSearch={projectSearch}
            setProjectSearch={setProjectSearch} openingEngine={openingEngine} sessionAvailable={Boolean(session)}
            onRefresh={() => void refreshSchema()} onClose={() => setSidebarOpen(false)}
            onOpenTable={table => { const sql = buildTableSelectSql(table.schema, table.name); setTableFilterColumn(table.columns[0]?.name ?? ""); setTableFilterValue(""); setExecution(null); addQueryTab(`${table.name}.sql`, sql, { schema: table.schema, table: table.name }); void runQuery(sql); }}
          />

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
              <DatabaseStudioResults
                execution={execution} resultIndex={resultIndex} onResultIndex={setResultIndex}
                visibleResult={visibleResult} activeResultIsTable={activeResultIsTable} activeTable={activeTable ?? null}
                activeTableCanEdit={activeTableCanEdit} activeQuery={activeQuery} onRowDialog={setRowDialog}
                onDownloadCsv={downloadCsv} tableFilterColumn={tableFilterColumn} onTableFilterColumn={setTableFilterColumn}
                tableFilterValue={tableFilterValue} onTableFilterValue={setTableFilterValue}
                onFilter={event => void filterTableRows(event)} onClearFilter={() => void clearTableFilter()}
                busy={busy} queryError={queryError} onDeleteRow={row => void deleteTableRow(row)}
              />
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
