"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpenText, Check, ChevronDown, Clipboard, Copy, Download, FilePlus2, FileText, Folder, FolderOpen, PackagePlus, PanelLeftClose, PanelLeftOpen, Play, Plus, RotateCcw, Save, Scissors, Search, Square, Trash2, Undo2, Upload, X } from "lucide-react";
import { NotebookVariables } from "./NotebookVariables";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import { NotebookStudioCells } from "./NotebookStudioCells";
import { useNotebookStudioFiles, type NotebookNotice as Notice, type NotebookStarterKey as StarterKey } from "./useNotebookStudioFiles";
import { useNotebookCellActions } from "./useNotebookCellActions";
import { buildNotebookDisplayState } from "./notebookStudioDisplayState";
import { NOTEBOOK_MAX_STREAM_CHARS, type NotebookKernelStatus } from "./notebookKernelSandbox";
import {
  copyNotebookAsNew, createCell, getNotebookFolder, getNotebookLanguage,
  getNotebookTitle, parseNotebook, SUPPORTED_PYODIDE_PACKAGES,
  updateNotebookFolder, updateNotebookLanguage, updateNotebookTitle,
  type NotebookCell, type NotebookDataFile, type NotebookDocument, type NotebookLanguage, type NotebookOutput,
} from "./notebookModel";
import {
  getNotebook, listNotebookFiles, listNotebooks, saveNotebook, type NotebookSummary,
} from "./notebookStorage";
import "./notebookStudio.css";

import { cellWithOutputs, createDefaultNotebook, LEGACY_STORAGE_KEY, makeErrorOutput, outputText } from "./notebookStudioHelpers";

export function NotebookStudioUtility() {
  const [notebook, setNotebook] = useState<NotebookDocument | null>(null);
  const [summaries, setSummaries] = useState<NotebookSummary[]>([]);
  const [files, setFiles] = useState<NotebookDataFile[]>([]);
  const [filesNotebookId, setFilesNotebookId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(258);
  const [resizingSidebar, setResizingSidebar] = useState(false);
  const [selectedCellId, setSelectedCellId] = useState("");
  const [editingMarkdownId, setEditingMarkdownId] = useState("");
  const [collapsedCode, setCollapsedCode] = useState<Set<string>>(() => new Set());
  const [collapsedOutput, setCollapsedOutput] = useState<Set<string>>(() => new Set());
  const [activeTabIds, setActiveTabIds] = useState<string[]>([]);
  const [variablesOpen, setVariablesOpen] = useState(false);
  const [kernelMounted, setKernelMounted] = useState(false);
  const [kernelStatus, setKernelStatus] = useState<NotebookKernelStatus>("idle");
  const [kernelDetail, setKernelDetail] = useState("Python runtime loads on first execution");
  const [runningCellId, setRunningCellId] = useState("");
  const [runningAll, setRunningAll] = useState(false);
  const [packagePickerOpen, setPackagePickerOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<string>("numpy");
  const [notebookFilter, setNotebookFilter] = useState("");
  const [starterChoice, setStarterChoice] = useState<StarterKey>("blank");

  const documentRef = useRef<NotebookDocument | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const kernelRef = useRef<NotebookKernelHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notebookInputRef = useRef<HTMLInputElement>(null);
  const pendingOperationRef = useRef<(() => void) | null>(null);
  const cellClipboardRef = useRef<NotebookCell | null>(null);
  const dragCellIdRef = useRef<string | null>(null);
  const streamOutputRef = useRef(new Map<string, NotebookOutput[]>());
  const requestCellRef = useRef(new Map<string, { notebookId: string; cellId: string; source: string }>());
  const kernelStatusRef = useRef<NotebookKernelStatus>("idle");
  const kernelMountedRef = useRef(false);
  const executionCountRef = useRef(0);
  const revisionRef = useRef(0);
  const dirtyRef = useRef(false);
  const structuralHistoryRef = useRef<NotebookDocument[]>([]);

  documentRef.current = notebook;
  kernelStatusRef.current = kernelStatus;
  kernelMountedRef.current = kernelMounted;
  const activeNotebookId = notebook?.id;

  const replaceCurrent = useCallback((update: (current: NotebookDocument) => NotebookDocument, structural = false) => {
    const current = documentRef.current;
    if (!current) return;
    const next = update(current);
    if (next === current) return;
    if (structural) {
      structuralHistoryRef.current = [...structuralHistoryRef.current.slice(-19), structuredClone(current)];
    }
    documentRef.current = next;
    setNotebook(next);
    revisionRef.current += 1;
    dirtyRef.current = true;
    setSaveState("dirty");
  }, []);

  const refreshSummaries = useCallback(async () => {
    try { setSummaries(await listNotebooks()); }
    catch (error) { setStorageAvailable(false); setNotice({ tone: "error", text: `Notebook list could not be read: ${String(error)}` }); }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        let listed = await listNotebooks();
        if (!listed.length) {
          const legacyText = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacyText) {
            try {
              const candidates = JSON.parse(legacyText) as unknown[];
              for (const candidate of Array.isArray(candidates) ? candidates : []) {
                const migrated = copyNotebookAsNew(parseNotebook(candidate));
                await saveNotebook(migrated);
              }
              localStorage.removeItem(LEGACY_STORAGE_KEY);
              listed = await listNotebooks();
            } catch {
              if (!cancelled) setNotice({ tone: "info", text: "An older notebook could not be migrated automatically. Import its .lynotebook.json backup to keep the content." });
            }
          }
        }
        let initial = listed[0] ? await getNotebook(listed[0].id) : undefined;
        if (!initial) {
          initial = createDefaultNotebook();
          initial = await saveNotebook(initial);
          listed = await listNotebooks();
        }
        if (cancelled) return;
        documentRef.current = initial;
        setNotebook(initial);
        executionCountRef.current = Math.max(0, ...initial.cells.map(cell => cell.execution_count ?? 0));
        setSummaries(listed);
        setActiveTabIds([initial.id]);
        setSelectedCellId(initial.cells[0]?.id ?? "");
        setStorageAvailable(true);
        dirtyRef.current = false;
      } catch (error) {
        if (cancelled) return;
        const fallback = createDefaultNotebook();
        documentRef.current = fallback;
        setNotebook(fallback);
        setStorageAvailable(false);
        setSaveState("error");
        setNotice({ tone: "error", text: `Browser storage is unavailable. Your current notebook is temporary; export it to keep a backup. ${String(error)}` });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void initialize();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!activeNotebookId) return;
    let cancelled = false;
    void listNotebookFiles(activeNotebookId).then(items => { if (!cancelled) { setFiles(items); setFilesNotebookId(activeNotebookId); } }).catch(error => {
      if (!cancelled) { setFiles([]); setFilesNotebookId(activeNotebookId); setNotice({ tone: "error", text: `Project files could not be loaded: ${String(error)}` }); }
    });
    return () => { cancelled = true; };
  }, [activeNotebookId]);

  useEffect(() => {
    if (!notebook || !dirtyRef.current || !storageAvailable) return;
    const currentRevision = revisionRef.current;
    const snapshot = structuredClone(notebook);
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      void saveNotebook(snapshot).then(async saved => {
        if (documentRef.current?.id !== saved.id || revisionRef.current !== currentRevision) return;
        dirtyRef.current = false;
        setSaveState("saved");
        await refreshSummaries();
      }).catch(error => {
        if (documentRef.current?.id === snapshot.id && revisionRef.current === currentRevision) {
          setSaveState("error");
          setNotice({ tone: "error", text: `Autosave failed. Export a backup before leaving this page. ${String(error)}` });
        }
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [notebook, refreshSummaries, storageAvailable]);

  useEffect(() => {
    if (!resizingSidebar) return;
    const move = (event: PointerEvent) => {
      const bounds = workspaceRef.current?.getBoundingClientRect();
      if (!bounds) return;
      setSidebarWidth(Math.max(190, Math.min(450, event.clientX - bounds.left)));
    };
    const finish = () => setResizingSidebar(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish, { once: true });
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", finish); };
  }, [resizingSidebar]);

  useEffect(() => {
    const listener = (event: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "saving" || saveState === "error") event.preventDefault();
    };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [saveState]);

  const handleKernelStatus = useCallback((status: NotebookKernelStatus, detail?: string) => {
    kernelStatusRef.current = status;
    setKernelStatus(status);
    if (detail) setKernelDetail(detail);
    if (status === "ready" || status === "idle") {
      const pending = pendingOperationRef.current;
      if (pending) {
        pendingOperationRef.current = null;
        window.setTimeout(pending, 0);
      }
    }
  }, []);

  const updateCellById = useCallback((id: string, transform: (cell: NotebookCell) => NotebookCell, structural = false) => {
    replaceCurrent(current => ({ ...current, cells: current.cells.map(cell => cell.id === id ? transform(cell) : cell) }), structural);
  }, [replaceCurrent]);

  const handleKernelStream = useCallback((requestId: string, name: "stdout" | "stderr", text: string) => {
    const run = requestCellRef.current.get(requestId);
    if (!run || documentRef.current?.id !== run.notebookId) return;
    const outputs = streamOutputRef.current.get(requestId) ?? [];
    const last = outputs[outputs.length - 1];
    if (last?.output_type === "stream" && last.name === name) {
      const oldText = typeof last.text === "string" ? last.text : last.text.join("");
      outputs[outputs.length - 1] = { ...last, text: (oldText + text).slice(0, NOTEBOOK_MAX_STREAM_CHARS) };
    } else outputs.push({ output_type: "stream", name, text: text.slice(0, NOTEBOOK_MAX_STREAM_CHARS) });
    streamOutputRef.current.set(requestId, outputs);
    const current = documentRef.current;
    const cell = current?.cells.find(item => item.id === run.cellId);
    if (!current || !cell || cell.source !== run.source) return;
    replaceCurrent(doc => ({ ...doc, cells: doc.cells.map(item => item.id === run.cellId ? { ...item, outputs: [...outputs] } : item) }));
  }, [replaceCurrent]);

  const ensureKernel = useCallback((operation: () => void) => {
    const status = kernelStatusRef.current;
    if ((status === "ready" || status === "idle") && kernelRef.current) return operation();
    pendingOperationRef.current = operation;
    if (!kernelMountedRef.current) setKernelMounted(true);
  }, []);

  const executeCell = useCallback(async (cellId: string): Promise<boolean> => {
    const snapshot = documentRef.current;
    const cell = snapshot?.cells.find(item => item.id === cellId);
    if (!snapshot || !cell || cell.cell_type !== "code" || !kernelRef.current) return true;
    const source = cell.source;
    const requestId = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    requestCellRef.current.set(requestId, { notebookId: snapshot.id, cellId, source });
    streamOutputRef.current.set(requestId, []);
    setRunningCellId(cellId);
    updateCellById(cellId, current => ({ ...current, outputs: [], execution_count: null }));
    try {
      const result = await kernelRef.current.run(requestId, source, getNotebookLanguage(snapshot));
      const latest = documentRef.current;
      const currentCell = latest?.cells.find(item => item.id === cellId);
      if (!latest || latest.id !== snapshot.id || !currentCell || currentCell.source !== source) return false;
      const count = ++executionCountRef.current;
      const combined = cellWithOutputs(currentCell, [...(currentCell.outputs ?? []), ...result], count);
      updateCellById(cellId, () => combined);
      return !combined.outputs?.some(output => output.output_type === "error");
    } catch (error) {
      const latest = documentRef.current;
      const currentCell = latest?.cells.find(item => item.id === cellId);
      if (latest?.id === snapshot.id && currentCell?.source === source) {
        const count = ++executionCountRef.current;
        updateCellById(cellId, current => cellWithOutputs(current, [...(current.outputs ?? []), makeErrorOutput(error)], count));
      }
      return false;
    } finally {
      requestCellRef.current.delete(requestId);
      streamOutputRef.current.delete(requestId);
      setRunningCellId(current => current === cellId ? "" : current);
    }
  }, [updateCellById]);

  const cellActions = useNotebookCellActions({ documentRef, cellClipboardRef, structuralHistoryRef, revisionRef, dirtyRef, selectedCellId, dragCellIdRef, replaceCurrent, setNotebook, setNotice, setSaveState, setSelectedCellId, setEditingMarkdownId });
  const { addCell, moveBy, copyCell, pasteCell, duplicateCell, undoStructure, insertCellRelative, handleWorkspaceKeys, beginCellDrag, dropCell } = cellActions;

  const runCell = useCallback((cellId: string, advance = false, insertBelow = false) => {
    const current = documentRef.current;
    const cell = current?.cells.find(item => item.id === cellId);
    if (!current || !cell) return;
    setSelectedCellId(cellId);
    if (cell.cell_type !== "code") {
      setEditingMarkdownId("");
      const next = current.cells[current.cells.findIndex(item => item.id === cellId) + 1];
      if (advance && next) setSelectedCellId(next.id);
      else if ((advance || insertBelow) && !next) addCell(insertBelow ? "code" : "code", current.cells.length);
      return;
    }
    ensureKernel(() => {
      void executeCell(cellId).then(success => {
        if (!success) return;
        const latest = documentRef.current;
        if (!latest || latest.id !== current.id) return;
        const index = latest.cells.findIndex(item => item.id === cellId);
        if (insertBelow) {
          const newCell = createCell("code");
          replaceCurrent(doc => { const cells = [...doc.cells]; cells.splice(index + 1, 0, newCell); return { ...doc, cells }; }, true);
          setSelectedCellId(newCell.id);
        } else if (advance) {
          const next = latest.cells[index + 1];
          if (next) setSelectedCellId(next.id);
          else addCell("code", latest.cells.length);
        }
      });
    });
  }, [addCell, ensureKernel, executeCell, replaceCurrent]);

  const runAll = useCallback(async (ids?: string[]) => {
    const current = documentRef.current;
    if (!current) return;
    const snapshotIds = ids ?? current.cells.filter(cell => cell.cell_type === "code").map(cell => cell.id);
    setRunningAll(true);
    ensureKernel(() => {
      void (async () => {
        try {
          for (const id of snapshotIds) {
            if (documentRef.current?.id !== current.id) break;
            const ok = await executeCell(id);
            if (!ok) break;
          }
        } finally { setRunningAll(false); }
      })();
    });
  }, [ensureKernel, executeCell]);

  const activeFiles = notebook && filesNotebookId === notebook.id ? files : [];
  const fileActions = useNotebookStudioFiles({
    documentRef, activeTabIds, storageAvailable, filesNotebookId, activeFiles, runningAll, runningCellId,
    kernelStatusRef, executionCountRef, revisionRef, dirtyRef, pendingOperationRef, starterChoice, selectedPackage,
    replaceCurrent, setNotebook, setNotice, setSaveState, setActiveTabIds, setSelectedCellId,
    setEditingMarkdownId, setCollapsedCode, setCollapsedOutput, setRunningCellId, setRunningAll,
    setKernelMounted, setKernelStatus, setKernelDetail, setFiles, setSummaries, setStarterChoice,
    setPackagePickerOpen, refreshSummaries, runAll, kernelRef, kernelMountedRef, updateCellById,
  });
  const {
    openNotebook, closeTab, createNotebookFromChoice, importNotebookFile, exportNotebook,
    uploadDataFiles, removeDataFile, downloadDataFile, renameDataFile, saveManual, createNewFolder, deleteSavedNotebook,
    restartKernel, installPackage, updateCellSource, changeCellType,
  } = fileActions;

  const runRange = useCallback((position: "above" | "below") => {
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === selectedCellId) ?? -1;
    if (!current || index < 0) return;
    const ids = current.cells.slice(position === "above" ? 0 : index + 1, position === "above" ? index : undefined).filter(cell => cell.cell_type === "code").map(cell => cell.id);
    void runAll(ids);
  }, [runAll, selectedCellId]);

  const changeKernelLanguage = useCallback((language: NotebookLanguage) => {
    if (!notebook || getNotebookLanguage(notebook) === language || runningAll || runningCellId) return;
    replaceCurrent(current => updateNotebookLanguage(current, language));
    pendingOperationRef.current = null;
    setKernelMounted(false);
    setKernelStatus("idle");
    setKernelDetail(language === "python" ? "Python runtime loads on first execution" : "JavaScript kernel ready");
  }, [notebook, replaceCurrent, runningAll, runningCellId]);

  const { kernelText, visibleSummaries, folders, tabs, workspaceStyle } = useMemo(() => buildNotebookDisplayState({ notebook, kernelStatus, filter: notebookFilter, summaries, activeTabIds, sidebarWidth, files, filesNotebookId }), [notebook, kernelStatus, notebookFilter, summaries, activeTabIds, sidebarWidth, files, filesNotebookId]);

  if (isLoading || !notebook) return <section className="notebook-studio notebook-studio-loading" aria-label="Notebook Studio" aria-busy="true"><BookOpenText size={20}/><span>Opening your notebooks…</span></section>;

  return <section className="notebook-studio" aria-label="Notebook Studio">
    <header className="notebook-projectbar">
      <button type="button" className="notebook-icon-button" aria-label={sidebarOpen ? "Hide file browser" : "Show file browser"} title={sidebarOpen ? "Hide file browser" : "Show file browser"} onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <PanelLeftClose size={17}/> : <PanelLeftOpen size={17}/>}</button>
      <BookOpenText size={18} aria-hidden="true" className="notebook-project-icon"/>
      <label className="notebook-title-field"><span className="sr-only">Notebook title</span><input aria-label="Notebook title" value={getNotebookTitle(notebook)} maxLength={160} onChange={event => replaceCurrent(current => updateNotebookTitle(current, event.target.value))}/></label>
      <label className="notebook-folder-field"><Folder size={14}/><span className="sr-only">Notebook folder</span><input aria-label="Notebook folder" value={getNotebookFolder(notebook)} maxLength={80} onChange={event => replaceCurrent(current => updateNotebookFolder(current, event.target.value))} onBlur={() => { if (!getNotebookFolder(documentRef.current ?? notebook).trim()) replaceCurrent(current => updateNotebookFolder(current, "My notebooks")); }}/></label>
      <span className={`notebook-save-state is-${saveState}`} role="status" title={kernelDetail}>{saveState === "saved" ? <><Check size={13}/> Saved</> : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save issue" : "Unsaved changes"}</span>
      <button type="button" className="notebook-project-action" onClick={() => void saveManual()} title="Save now"><Save size={15}/><span>Save</span></button>
      <button type="button" className="notebook-project-action" onClick={exportNotebook} title="Download Jupyter notebook"><Download size={15}/><span>Export .ipynb</span></button>
      <button type="button" className="notebook-project-action" onClick={() => notebookInputRef.current?.click()} title="Import Jupyter notebook"><Upload size={15}/><span>Import</span></button>
      <input ref={notebookInputRef} hidden type="file" accept=".ipynb,.json,.lynotebook.json,application/x-ipynb+json,application/json" onChange={event => { void importNotebookFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/>
    </header>

    <div className="notebook-commandbar" role="toolbar" aria-label="Notebook actions">
      <button type="button" className="notebook-command-button" aria-pressed={variablesOpen} onClick={() => setVariablesOpen(v => !v)}>Variables</button>
      <div className="notebook-command-group">
        <label className="notebook-starter-select"><span className="sr-only">New notebook template</span><select aria-label="New notebook template" value={starterChoice} onChange={event => setStarterChoice(event.target.value as StarterKey)}>
          <option value="blank">Blank Python notebook</option><option value="python">Python fundamentals</option><option value="numpy">NumPy arrays</option><option value="pandas">Pandas analysis</option><option value="matplotlib">Matplotlib visualization</option><option value="statistics">Introductory statistics</option><option value="sympy">Symbolic math with SymPy</option><option value="numerical">Numerical methods</option>
        </select></label>
        <button type="button" className="notebook-command-button is-primary" onClick={createNotebookFromChoice}><FilePlus2 size={15}/> New</button>
        <button type="button" className="notebook-command-button" onClick={() => addCell("code")}><Plus size={15}/> Code</button>
        <button type="button" className="notebook-command-button" onClick={() => addCell("markdown")}><Plus size={15}/> Text</button>
      </div>
      <div className="notebook-command-group notebook-cell-edit-actions">
        <button type="button" className="notebook-icon-button" title="Cut selected cell" aria-label="Cut selected cell" disabled={!selectedCellId} onClick={() => copyCell(selectedCellId, true)}><Scissors size={15}/></button>
        <button type="button" className="notebook-icon-button" title="Copy selected cell" aria-label="Copy selected cell" disabled={!selectedCellId} onClick={() => copyCell(selectedCellId)}><Copy size={15}/></button>
        <button type="button" className="notebook-icon-button" title="Paste cell below" aria-label="Paste cell below" onClick={() => { const index = notebook.cells.findIndex(cell => cell.id === selectedCellId); pasteCell(index + 1); }}><Clipboard size={15}/></button>
        <button type="button" className="notebook-icon-button" title="Undo structural edit" aria-label="Undo structural edit" disabled={!structuralHistoryRef.current.some(entry => entry.id === notebook?.id)} onClick={undoStructure}><Undo2 size={15}/></button>
      </div>
      <div className="notebook-command-group notebook-execution-actions">
        <button type="button" className="notebook-command-button" disabled={runningAll || Boolean(runningCellId)} onClick={() => runRange("above")}>Run above</button>
        <button type="button" className="notebook-command-button is-primary" disabled={runningAll || Boolean(runningCellId)} onClick={() => void runAll()}><Play size={15}/> Run all</button>
        <button type="button" className="notebook-command-button" disabled={runningAll || Boolean(runningCellId)} onClick={() => runRange("below")}>Run below</button>
        <button type="button" className="notebook-icon-button" title="Clear all cell outputs" aria-label="Clear all outputs" disabled={!notebook.cells.some(cell => cell.outputs?.length)} onClick={() => replaceCurrent(current => ({ ...current, cells: current.cells.map(cell => cell.cell_type === "code" ? { ...cell, outputs: [], execution_count: null } : cell) }))}><Trash2 size={15}/></button>
        {(runningCellId || runningAll) ? <button type="button" className="notebook-command-button is-stop" onClick={() => kernelRef.current?.restart("Execution interrupted. The isolated kernel restarted, so in-memory variables were cleared.")}><Square size={14}/> Interrupt</button> : <button type="button" className="notebook-icon-button" title="Restart kernel and clear variables" aria-label="Restart kernel" onClick={() => restartKernel(false)}><RotateCcw size={15}/></button>}
        <button type="button" className="notebook-command-button" disabled={runningAll || Boolean(runningCellId)} onClick={() => restartKernel(true)}><RotateCcw size={14}/> Restart &amp; run all</button>
      </div>
      <div className="notebook-kernel-controls">
        <span className={`notebook-kernel-indicator is-${kernelStatus}`} aria-hidden="true"/>
        <label className="notebook-kernel-select"><span className="sr-only">Select notebook kernel</span><select aria-label="Select notebook kernel" value={getNotebookLanguage(notebook)} disabled={Boolean(runningCellId) || runningAll} onChange={event => changeKernelLanguage(event.target.value as NotebookLanguage)}><option value="python">Python 3 · Pyodide</option><option value="javascript">JavaScript</option></select></label>
        <span className="notebook-kernel-name" title={kernelDetail}>{kernelText}</span>
        {getNotebookLanguage(notebook) === "python" && <button type="button" className="notebook-icon-button" title="Load a supported Pyodide package" aria-label="Load package" onClick={() => setPackagePickerOpen(value => !value)}><PackagePlus size={15}/></button>}
      </div>
    </div>

    {packagePickerOpen && <div className="notebook-package-popover" role="group" aria-label="Load a Python package"><span>Load a package from the pinned Pyodide distribution</span><select aria-label="Package name" value={selectedPackage} onChange={event => setSelectedPackage(event.target.value)}>{SUPPORTED_PYODIDE_PACKAGES.map(name => <option value={name} key={name}>{name}</option>)}</select><button type="button" className="notebook-command-button is-primary" onClick={installPackage}>Load package</button><small>Only reviewed packages in the browser runtime are available. Custom PyPI URLs are blocked by the kernel sandbox.</small></div>}

    {notice && <div className={`notebook-notice is-${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"}><span>{notice.text}</span><button type="button" className="notebook-icon-button" aria-label="Dismiss notice" onClick={() => setNotice(null)}><X size={14}/></button></div>}

    {variablesOpen && <NotebookVariables kernel={kernelRef.current} ready={kernelStatus === "ready" && getNotebookLanguage(notebook) === "python"}/>}
    <div ref={workspaceRef} className={`notebook-workspace-shell ${sidebarOpen ? "" : "is-sidebar-collapsed"}`} style={workspaceStyle}>
      {sidebarOpen && <aside className="notebook-file-browser" aria-label="Notebook file browser">
        <div className="notebook-browser-heading"><strong>Project</strong><button type="button" className="notebook-icon-button" aria-label="Create notebook folder" title="Create folder" onClick={createNewFolder}><FolderOpen size={15}/></button></div>
        <label className="notebook-browser-search"><Search size={14}/><input aria-label="Filter notebooks" placeholder="Filter notebooks…" value={notebookFilter} onChange={event => setNotebookFilter(event.target.value)}/></label>
        <div className="notebook-file-tree" role="tree" aria-label="Saved notebooks">
          {folders.map(folder => <section className="notebook-folder-group" key={folder}>
            <div className="notebook-folder-heading"><ChevronDown size={13}/><Folder size={14}/><span>{folder}</span></div>
            {visibleSummaries.filter(item => item.folder === folder).map(item => <div key={item.id} className={`notebook-file-row ${notebook.id === item.id ? "is-active" : ""}`} role="treeitem" aria-current={notebook.id === item.id ? "page" : undefined}>
              <button type="button" className="notebook-file-open" onClick={() => void openNotebook(item.id)}><BookOpenText size={14}/><span>{item.title}</span></button>
              <button type="button" className="notebook-file-delete" aria-label={`Delete ${item.title}`} title="Delete notebook" onClick={() => void deleteSavedNotebook(item)}><Trash2 size={13}/></button>
            </div>)}
          </section>)}
          {!visibleSummaries.length && <p className="notebook-empty-file-list">No matching notebooks.</p>}
        </div>
        <div className="notebook-files-section">
          <div className="notebook-browser-heading"><strong>Data files</strong><button type="button" className="notebook-icon-button" aria-label="Upload project data files" title="Upload CSV, TSV, JSON, text, or image files" onClick={() => fileInputRef.current?.click()}><Upload size={15}/></button></div>
          <p className="notebook-file-help">Stored only in this browser. Python reads files from <code>data/</code>.</p>
          <input ref={fileInputRef} hidden type="file" multiple accept=".csv,.tsv,.json,.txt,.md,.png,.jpg,.jpeg,.webp,text/csv,text/tab-separated-values,application/json,text/plain,image/png,image/jpeg,image/webp" onChange={event => { void uploadDataFiles(event.currentTarget.files); event.currentTarget.value = ""; }}/>
          <div className="notebook-data-file-list" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void uploadDataFiles(event.dataTransfer.files); }}>
            {activeFiles.map(file => <div className="notebook-data-file" key={file.id}>
              <FileText size={14}/><span title={`${file.name} · ${Math.ceil(file.size / 1024)} KB`}>{file.name}</span>
              <button type="button" aria-label={`Download ${file.name}`} title="Download" onClick={() => downloadDataFile(file)}><Download size={13}/></button>
              <button type="button" aria-label={`Rename ${file.name}`} title="Rename" onClick={() => void renameDataFile(file)}><FileText size={13}/></button>
              <button type="button" aria-label={`Remove ${file.name}`} title="Remove" onClick={() => void removeDataFile(file)}><X size={13}/></button>
            </div>)}
            {!activeFiles.length && <button className="notebook-upload-empty" type="button" onClick={() => fileInputRef.current?.click()}>Drop files here or choose data</button>}
          </div>
          <small>CSV, TSV, JSON, text, and images · 25 MB per file</small>
        </div>
      </aside>}
      {sidebarOpen && <div
        className="notebook-sidebar-resizer"
        role="separator"
        aria-label="Resize notebook file browser"
        aria-orientation="vertical"
        aria-valuemin={190}
        aria-valuemax={450}
        aria-valuenow={sidebarWidth}
        tabIndex={0}
        onPointerDown={event => { event.preventDefault(); setResizingSidebar(true); }}
        onKeyDown={event => {
          if (event.key === "ArrowLeft") { event.preventDefault(); setSidebarWidth(value => Math.max(190, value - 16)); }
          if (event.key === "ArrowRight") { event.preventDefault(); setSidebarWidth(value => Math.min(450, value + 16)); }
        }}
      />}

      <main className="notebook-main" aria-label="Notebook editor">
        <div className="notebook-tabs" role="tablist" aria-label="Open notebooks">
          {tabs.map(tab => <div className={`notebook-tab ${tab.id === notebook.id ? "is-active" : ""}`} key={tab.id} role="presentation">
            <button type="button" role="tab" aria-selected={tab.id === notebook.id} onClick={() => void openNotebook(tab.id)}><BookOpenText size={13}/><span>{tab.title}</span></button>
            {tabs.length > 1 && <button type="button" className="notebook-tab-close" aria-label={`Close ${tab.title}`} onClick={() => void closeTab(tab.id)}><X size={12}/></button>}
          </div>)}
          <button type="button" className="notebook-tab-new" aria-label="New notebook" title="New notebook" onClick={createNotebookFromChoice}><Plus size={15}/></button>
        </div>

        <div className="notebook-main-scroll" onKeyDown={handleWorkspaceKeys}>
          <div className="notebook-notice-inline" aria-live="polite">{getNotebookLanguage(notebook) === "python" ? <><strong>Python runs locally in an isolated browser frame.</strong> The kernel has no access to Lycium sign-in state and can download runtime packages only from the pinned Pyodide CDN. Switching notebooks restarts the active kernel.</> : <><strong>JavaScript runs in the same isolated browser frame.</strong> Top-level variables persist between cells; standard Jupyter Python-only features are not available for this notebook.</>}</div>
          <NotebookStudioCells
            notebook={notebook}
            selectedCellId={selectedCellId}
            runningCellId={runningCellId}
            runningAll={runningAll}
            collapsedCode={collapsedCode}
            collapsedOutput={collapsedOutput}
            editingMarkdownId={editingMarkdownId}
            setSelectedCellId={setSelectedCellId}
            beginCellDrag={beginCellDrag}
            dropCell={dropCell}
            deleteCell={(id) => replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(cell => cell.id !== id) }), true)}
            runCell={runCell}
            changeCellType={changeCellType}
            setEditingMarkdownId={setEditingMarkdownId}
            insertCellRelative={insertCellRelative}
            setCollapsedCode={setCollapsedCode}
            moveBy={moveBy}
            duplicateCell={duplicateCell}
            copyCell={copyCell}
            updateCellSource={updateCellSource}
            setCollapsedOutput={setCollapsedOutput}
            outputText={outputText}
            setNotice={setNotice}
            updateCellById={updateCellById}
            addCell={addCell}
          />
        </div>
        <footer className="notebook-statusbar"><span><span className={`notebook-kernel-indicator is-${kernelStatus}`}/>{kernelText}</span><span>{notebook.cells.length} cells</span><span>Python 3.14 · Pyodide {"314.0.8"}</span><span>Shift+Enter runs · Ctrl/Cmd+Enter runs in place · Alt+Enter inserts below</span><span>Runs locally</span></footer>
      </main>
    </div>
    {kernelMounted && <NotebookKernelFrame key={notebook.id} ref={kernelRef} notebookId={notebook.id} files={activeFiles} onStatus={handleKernelStatus} onStream={handleKernelStream} onRestart={reason => {
      setRunningCellId(""); setRunningAll(false); setKernelDetail(reason);
    }}/>}
  </section>;
}
