"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import {
  ArrowDown, ArrowUp, BookOpenText, Check, ChevronDown, ChevronRight, Clipboard, Code2, Copy, Download,
  FilePlus2, FileText, Folder, FolderOpen, PackagePlus, PanelLeftClose, PanelLeftOpen, Play, Plus,
  RotateCcw, Save, Scissors, Search, Square, Trash2, Undo2, Upload, X,
} from "lucide-react";
import { NotebookCodeEditor } from "./NotebookCodeEditor";
import { NotebookMarkdownPreview } from "./NotebookMarkdownPreview";
import { NotebookOutputView } from "./NotebookOutputView";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import { NOTEBOOK_MAX_STREAM_CHARS, type NotebookKernelStatus } from "./notebookKernelSandbox";
import {
  copyNotebookAsNew, createCell, createNotebook, createStarterNotebook, getNotebookFolder, getNotebookLanguage,
  getNotebookTitle, NOTEBOOK_FILE_LIMIT, NOTEBOOK_MAX_CELL_SOURCE, NOTEBOOK_MAX_CELLS, NOTEBOOK_MAX_PROJECT_FILES, NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT, parseNotebook, serializeNotebook, SUPPORTED_PYODIDE_PACKAGES,
  updateNotebookFolder, updateNotebookLanguage, updateNotebookTitle,
  type NotebookCell, type NotebookCellType, type NotebookDataFile, type NotebookDocument, type NotebookLanguage, type NotebookOutput,
} from "./notebookModel";
import {
  deleteNotebook, deleteNotebookFile, getNotebook, listNotebookFiles, listNotebooks, renameNotebookFile,
  saveNotebook, saveNotebookFile, type NotebookSummary,
} from "./notebookStorage";
import "./notebookStudio.css";

const LEGACY_STORAGE_KEY = "lycium-notebook-studio-documents-v1";
const DEFAULT_PYTHON_NOTEBOOK: Array<[NotebookCellType, string]> = [
  ["markdown", "# Explore a reproducible dataset\n\nThis notebook combines Python, explanatory Markdown, tabular analysis, and a plot. Run the cells in order. The Python runtime and scientific packages download only when you first run code.\n\nThe sample models measurements from a normal distribution, $X \\sim \\mathcal{N}(100, 15^2)$."],
  ["code", "import numpy as np\nrng = np.random.default_rng(42)\ndata = rng.normal(100, 15, 1000)"],
  ["code", "import pandas as pd\ndf = pd.DataFrame({\"value\": data})\ndf.describe()"],
  ["code", "import matplotlib.pyplot as plt\nplt.hist(df[\"value\"], bins=20)\nplt.title(\"Distribution of sampled values\")\nplt.xlabel(\"Value\")\nplt.ylabel(\"Frequency\")\nplt.show()"],
];

type Notice = { tone: "error" | "info" | "success"; text: string };
type StarterKey = "blank" | "python" | "numpy" | "pandas" | "matplotlib" | "statistics" | "sympy" | "numerical";

function createDefaultNotebook(): NotebookDocument {
  const notebook = createNotebook("Scientific data analysis", "python");
  notebook.cells = DEFAULT_PYTHON_NOTEBOOK.map(([type, source]) => createCell(type, source));
  return notebook;
}

function outputText(output: NotebookOutput): string {
  if (output.output_type === "stream") return typeof output.text === "string" ? output.text : output.text.join("");
  if (output.output_type === "error") return `${output.ename}: ${output.evalue}\n${output.traceback.join("\n")}`;
  if (output.output_type === "unsupported") return JSON.stringify(output.original, null, 2);
  const plain = output.data["text/plain"];
  if (typeof plain === "string") return plain;
  if (Array.isArray(plain)) return plain.join("");
  return JSON.stringify(output.data, null, 2);
}

function makeErrorOutput(error: unknown): NotebookOutput {
  const message = error instanceof Error ? error.message : String(error);
  return { output_type: "error", ename: "NotebookError", evalue: message.slice(0, 4000), traceback: [] };
}

function cellWithOutputs(cell: NotebookCell, outputs: NotebookOutput[], executionCount: number): NotebookCell {
  return {
    ...cell,
    execution_count: executionCount,
    outputs: outputs.map(output => output.output_type === "execute_result" ? { ...output, execution_count: executionCount } : output),
  };
}

function cleanFileName(value: string): string {
  return value.replace(/[\\/\0]/g, "_").trim().slice(0, 120) || "data-file";
}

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
    if (structural) {
      structuralHistoryRef.current = [...structuralHistoryRef.current.slice(-19), structuredClone(current)];
    }
    const next = update(current);
    if (next === current) return;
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

  const addCell = useCallback((type: NotebookCellType, index?: number) => {
    const current = documentRef.current;
    if (!current) return;
    if (current.cells.length >= NOTEBOOK_MAX_CELLS) { setNotice({ tone: "error", text: `Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.` }); return; }
    const cell = createCell(type, type === "markdown" ? "## New section\n\nAdd an explanation. Write math as $x^2 + y^2$." : "");
    replaceCurrent(doc => {
      const cells = [...doc.cells];
      cells.splice(Math.max(0, Math.min(index ?? cells.length, cells.length)), 0, cell);
      return { ...doc, cells };
    }, true);
    setSelectedCellId(cell.id);
    setEditingMarkdownId(type === "markdown" ? cell.id : "");
  }, [replaceCurrent]);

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

  const moveCell = useCallback((cellId: string, targetIndex: number) => {
    replaceCurrent(current => {
      const from = current.cells.findIndex(cell => cell.id === cellId);
      if (from < 0 || targetIndex < 0 || targetIndex >= current.cells.length || from === targetIndex) return current;
      const cells = [...current.cells];
      const [moved] = cells.splice(from, 1);
      cells.splice(targetIndex, 0, moved);
      return { ...current, cells };
    }, true);
  }, [replaceCurrent]);

  const moveBy = useCallback((cellId: string, delta: number) => {
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === cellId) ?? -1;
    if (index >= 0) moveCell(cellId, index + delta);
  }, [moveCell]);

  const copyCell = useCallback((cellId: string, cut = false) => {
    const current = documentRef.current;
    const cell = current?.cells.find(item => item.id === cellId);
    if (!cell) return;
    cellClipboardRef.current = structuredClone(cell);
    try { void navigator.clipboard?.writeText(JSON.stringify(cell)); } catch { /* use the in-app cell clipboard */ }
    if (cut) replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(item => item.id !== cellId) }), true);
  }, [replaceCurrent]);

  const pasteCell = useCallback((index?: number) => {
    const current = documentRef.current;
    const clip = cellClipboardRef.current;
    if (!current || !clip) { setNotice({ tone: "info", text: "Copy or cut a cell first. Cell clipboard contents stay in this browser tab." }); return; }
    if (current.cells.length >= NOTEBOOK_MAX_CELLS) { setNotice({ tone: "error", text: `Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.` }); return; }
    const pasted = { ...structuredClone(clip), id: createCell().id };
    replaceCurrent(doc => { const cells = [...doc.cells]; cells.splice(Math.max(0, Math.min(index ?? cells.length, cells.length)), 0, pasted); return { ...doc, cells }; }, true);
    setSelectedCellId(pasted.id);
  }, [replaceCurrent]);

  const duplicateCell = useCallback((id: string) => {
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === id) ?? -1;
    if (index < 0 || !current) return;
    if (current.cells.length >= NOTEBOOK_MAX_CELLS) { setNotice({ tone: "error", text: `Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.` }); return; }
    const duplicate = { ...structuredClone(current.cells[index]), id: createCell().id };
    replaceCurrent(doc => { const cells = [...doc.cells]; cells.splice(index + 1, 0, duplicate); return { ...doc, cells }; }, true);
    setSelectedCellId(duplicate.id);
  }, [replaceCurrent]);

  const undoStructure = useCallback(() => {
    const prior = structuralHistoryRef.current.pop();
    if (!prior) return;
    documentRef.current = prior;
    setNotebook(prior);
    revisionRef.current += 1;
    dirtyRef.current = true;
    setSaveState("dirty");
    setSelectedCellId(prior.cells[0]?.id ?? "");
  }, []);

  const createAndOpen = useCallback(async (next: NotebookDocument): Promise<boolean> => {
    try {
      const saved = storageAvailable ? await saveNotebook(next) : next;
      documentRef.current = saved;
      setNotebook(saved);
      revisionRef.current += 1;
      dirtyRef.current = false;
      executionCountRef.current = Math.max(0, ...saved.cells.map(cell => cell.execution_count ?? 0));
      setSaveState(storageAvailable ? "saved" : "error");
      setActiveTabIds(current => [...new Set([...current, saved.id])]);
      setSelectedCellId(saved.cells[0]?.id ?? "");
      setEditingMarkdownId("");
      setCollapsedCode(new Set()); setCollapsedOutput(new Set());
      pendingOperationRef.current = null;
      setRunningCellId(""); setRunningAll(false);
      setKernelMounted(false); setKernelStatus("idle"); setKernelDetail("Python runtime loads on first execution");
      await refreshSummaries();
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: `Could not save the new notebook. ${String(error)}` });
      return false;
    }
  }, [refreshSummaries, storageAvailable]);

  const openNotebook = useCallback(async (id: string) => {
    if (documentRef.current?.id === id) return;
    try {
      if (documentRef.current && storageAvailable) await saveNotebook(documentRef.current);
      const target = await getNotebook(id);
      if (!target) throw new Error("That notebook is no longer available.");
      documentRef.current = target;
      setNotebook(target);
      revisionRef.current += 1;
      dirtyRef.current = false;
      executionCountRef.current = Math.max(0, ...target.cells.map(cell => cell.execution_count ?? 0));
      setSaveState("saved");
      setActiveTabIds(current => [...new Set([...current, id])]);
      setSelectedCellId(target.cells[0]?.id ?? "");
      setEditingMarkdownId("");
      setCollapsedCode(new Set()); setCollapsedOutput(new Set());
      pendingOperationRef.current = null;
      setRunningCellId(""); setRunningAll(false);
      setKernelMounted(false); setKernelStatus("idle"); setKernelDetail("Kernel is isolated per active notebook");
    } catch (error) { setNotice({ tone: "error", text: `Could not open this notebook: ${String(error)}` }); }
  }, [storageAvailable]);

  const closeTab = useCallback(async (id: string) => {
    const next = activeTabIds.filter(item => item !== id);
    if (!next.length) return;
    setActiveTabIds(next);
    if (documentRef.current?.id === id) await openNotebook(next[next.length - 1]);
  }, [activeTabIds, openNotebook]);

  const createNotebookFromChoice = useCallback(() => {
    const next = createStarterNotebook(starterChoice);
    void createAndOpen(next);
    setStarterChoice("blank");
  }, [createAndOpen, starterChoice]);

  const importNotebookFile = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error("Notebook files are limited to 25 MB.");
      const parsed = parseNotebook(JSON.parse(await file.text()), file.name.replace(/\.(ipynb|json)$/i, ""));
      const imported = copyNotebookAsNew(parsed, getNotebookTitle(parsed));
      if (!await createAndOpen(imported)) return;
      const kernel = parsed.metadata.kernelspec && typeof parsed.metadata.kernelspec === "object" ? parsed.metadata.kernelspec as Record<string, unknown> : {};
      const warnings = [];
      if (kernel.language !== "python" && kernel.language !== "javascript") warnings.push(`Kernel “${String(kernel.name ?? kernel.language ?? "unknown")}” is not supported; select Python or JavaScript before running cells.`);
      if (parsed.cells.some(cell => /^\s*(?:%%|%|!)/m.test(cell.source))) warnings.push("Jupyter magic and shell commands are preserved but not executed by these browser kernels.");
      if (parsed.metadata.widgets) warnings.push("Widget state is preserved in notebook metadata but is not interactive here.");
      if (parsed.cells.some(cell => cell.outputs?.some(output => output.output_type === "unsupported"))) warnings.push("Some output types were preserved but cannot be rendered in this reader.");
      setNotice({ tone: warnings.length ? "info" : "success", text: `Notebook imported as a new document. Its code was not executed.${warnings.length ? ` ${warnings.join(" ")}` : ""}` });
    } catch (error) { setNotice({ tone: "error", text: `Could not import notebook: ${String(error)}` }); }
  };

  const exportNotebook = useCallback(() => {
    const current = documentRef.current;
    if (!current) return;
    const blob = new Blob([JSON.stringify(serializeNotebook(current), null, 2)], { type: "application/x-ipynb+json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${getNotebookTitle(current).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "notebook"}.ipynb`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const uploadDataFiles = async (selected: FileList | null) => {
    const current = documentRef.current;
    if (!current || !selected) return;
    if (runningAll || runningCellId || kernelStatusRef.current === "busy" || kernelStatusRef.current === "loading-packages") { setNotice({ tone: "info", text: "Wait for code execution to finish before changing project files." }); return; }
    if (filesNotebookId !== current.id) { setNotice({ tone: "info", text: "Wait for this notebook's project files to finish loading before uploading." }); return; }
    const importedFiles = Array.from(selected);
    const trackedFiles = new Map(activeFiles.map(item => [item.name, item.size]));
    let totalBytes = [...trackedFiles.values()].reduce((sum, size) => sum + size, 0);
    for (const file of importedFiles) {
      if (file.size > NOTEBOOK_FILE_LIMIT) { setNotice({ tone: "error", text: `${file.name} is larger than the 25 MB per-file limit.` }); continue; }
      const name = cleanFileName(file.name);
      const previousSize = trackedFiles.get(name) ?? 0;
      const exists = trackedFiles.has(name);
      if (exists && !window.confirm(`Replace the existing project file “${name}”?`)) continue;
      if (!exists && trackedFiles.size >= NOTEBOOK_MAX_PROJECT_FILES) { setNotice({ tone: "error", text: `A notebook project can contain up to ${NOTEBOOK_MAX_PROJECT_FILES} data files.` }); continue; }
      if (totalBytes - previousSize + file.size > NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT) { setNotice({ tone: "error", text: "Notebook project data files are limited to 100 MB total." }); continue; }
      let saved = false;
      try { await saveNotebookFile(current.id, file, name); saved = true; }
      catch (error) { setNotice({ tone: "error", text: `Could not store ${name}: ${String(error)}` }); }
      if (saved) {
        totalBytes = totalBytes - previousSize + file.size;
        trackedFiles.set(name, file.size);
      }
    }
    try { setFiles(await listNotebookFiles(current.id)); }
    catch (error) { setNotice({ tone: "error", text: `Could not refresh project files: ${String(error)}` }); }
  };

  const removeDataFile = async (file: NotebookDataFile) => {
    if (runningAll || runningCellId || kernelStatusRef.current === "busy" || kernelStatusRef.current === "loading-packages") { setNotice({ tone: "info", text: "Wait for code execution to finish before changing project files." }); return; }
    if (!window.confirm(`Remove ${file.name} from this notebook project?`)) return;
    try { await deleteNotebookFile(file.id); setFiles(await listNotebookFiles(file.notebookId)); }
    catch (error) { setNotice({ tone: "error", text: `Could not remove the project file: ${String(error)}` }); }
  };

  const downloadDataFile = (file: NotebookDataFile) => {
    const href = URL.createObjectURL(file.blob);
    const anchor = document.createElement("a"); anchor.href = href; anchor.download = file.name; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  const renameDataFile = async (file: NotebookDataFile) => {
    if (runningAll || runningCellId || kernelStatusRef.current === "busy" || kernelStatusRef.current === "loading-packages") { setNotice({ tone: "info", text: "Wait for code execution to finish before changing project files." }); return; }
    const proposed = window.prompt("Rename project file", file.name);
    if (proposed === null || !proposed.trim()) return;
    try { await renameNotebookFile(file, cleanFileName(proposed)); setFiles(await listNotebookFiles(file.notebookId)); }
    catch (error) { setNotice({ tone: "error", text: `Could not rename the project file: ${String(error)}` }); }
  };

  const saveManual = useCallback(async () => {
    const current = documentRef.current;
    if (!current) return;
    if (!storageAvailable) { exportNotebook(); return; }
    setSaveState("saving");
    const revision = revisionRef.current;
    try {
      await saveNotebook(current);
      if (documentRef.current?.id === current.id && revisionRef.current === revision) { dirtyRef.current = false; setSaveState("saved"); }
      await refreshSummaries();
      setNotice({ tone: "success", text: "Notebook saved in this browser." });
    } catch (error) { setSaveState("error"); setNotice({ tone: "error", text: `Save failed. Export a backup. ${String(error)}` }); }
  }, [exportNotebook, refreshSummaries, storageAvailable]);

  const restartKernel = useCallback((runAllAfter = false) => {
    if (!kernelMountedRef.current) {
      setKernelMounted(true);
      if (runAllAfter) pendingOperationRef.current = () => { void runAll(); };
      return;
    }
    if (runAllAfter) pendingOperationRef.current = () => { void runAll(); };
    kernelRef.current?.restart("Kernel restarted; Python variables and imports in memory were cleared.");
  }, [runAll]);

  const installPackage = useCallback(() => {
    if (!(SUPPORTED_PYODIDE_PACKAGES as readonly string[]).includes(selectedPackage)) return;
    if (!kernelMountedRef.current) {
      pendingOperationRef.current = () => kernelRef.current?.installPackage(selectedPackage);
      setKernelMounted(true);
    } else if (kernelStatusRef.current === "idle" || kernelStatusRef.current === "ready") {
      kernelRef.current?.installPackage(selectedPackage);
    } else setNotice({ tone: "info", text: "Wait for the current cell to finish before loading another package." });
    setPackagePickerOpen(false);
  }, [selectedPackage]);

  const updateCellSource = useCallback((cellId: string, source: string) => {
    if (source.length > NOTEBOOK_MAX_CELL_SOURCE) {
      setNotice({ tone: "error", text: "A cell is limited to 500,000 characters." });
      return;
    }
    updateCellById(cellId, cell => ({ ...cell, source, ...(cell.cell_type === "code" ? { outputs: [], execution_count: null } : {}) }));
  }, [updateCellById]);

  const changeCellType = useCallback((cellId: string, type: NotebookCellType) => {
    updateCellById(cellId, cell => ({ ...cell, cell_type: type, ...(type === "code" ? { outputs: [], execution_count: null } : { outputs: undefined, execution_count: undefined }) }), true);
    setEditingMarkdownId(type === "markdown" ? cellId : "");
  }, [updateCellById]);

  const createNewFolder = () => {
    const proposed = window.prompt("New notebook folder name", "Course project");
    if (proposed?.trim()) replaceCurrent(current => updateNotebookFolder(current, proposed.trim()));
  };

  const deleteSavedNotebook = async (summary: NotebookSummary) => {
    if (!window.confirm(`Delete “${summary.title}” and its project files? This cannot be undone.`)) return;
    try {
      await deleteNotebook(summary.id);
      setActiveTabIds(current => current.filter(id => id !== summary.id));
      const remaining = await listNotebooks(); setSummaries(remaining);
      if (documentRef.current?.id === summary.id) {
        const next = remaining[0] ? await getNotebook(remaining[0].id) : await saveNotebook(createDefaultNotebook());
        if (next) { documentRef.current = next; setNotebook(next); dirtyRef.current = false; revisionRef.current += 1; executionCountRef.current = Math.max(0, ...next.cells.map(cell => cell.execution_count ?? 0)); setActiveTabIds([next.id]); setSelectedCellId(next.cells[0]?.id ?? ""); setKernelMounted(false); }
      }
    } catch (error) { setNotice({ tone: "error", text: `Could not delete notebook: ${String(error)}` }); }
  };

  const insertCellRelative = useCallback((cellId: string, direction: "above" | "below", type: NotebookCellType) => {
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === cellId) ?? -1;
    if (index >= 0) addCell(type, index + (direction === "below" ? 1 : 0));
  }, [addCell]);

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

  const handleWorkspaceKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".cm-content,input,textarea,select,button,[contenteditable='true']")) return;
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === selectedCellId) ?? -1;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") { event.preventDefault(); copyCell(selectedCellId); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "x") { event.preventDefault(); copyCell(selectedCellId, true); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "v") { event.preventDefault(); pasteCell(index < 0 ? undefined : index + 1); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undoStructure(); }
    else if (event.key === "ArrowDown" && current && index >= 0 && index < current.cells.length - 1) { event.preventDefault(); setSelectedCellId(current.cells[index + 1].id); }
    else if (event.key === "ArrowUp" && current && index > 0) { event.preventDefault(); setSelectedCellId(current.cells[index - 1].id); }
    else if (event.key === "Enter" && selectedCellId) { event.preventDefault(); document.querySelector<HTMLElement>(`[data-notebook-cell="${CSS.escape(selectedCellId)}"] .cm-content`)?.focus(); }
    else if (event.key.toLowerCase() === "a" && index >= 0) { event.preventDefault(); addCell("code", index); }
    else if (event.key.toLowerCase() === "b" && index >= 0) { event.preventDefault(); addCell("code", index + 1); }
    else if (event.key.toLowerCase() === "x" && selectedCellId) { event.preventDefault(); replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(cell => cell.id !== selectedCellId) }), true); }
  };

  const beginCellDrag = (event: DragEvent<HTMLElement>, id: string) => {
    dragCellIdRef.current = id;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    event.currentTarget.classList.add("is-dragging");
  };

  const dropCell = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    const sourceId = dragCellIdRef.current ?? event.dataTransfer.getData("text/plain");
    const current = documentRef.current;
    if (!current || !sourceId || sourceId === targetId) return;
    const from = current.cells.findIndex(cell => cell.id === sourceId);
    const target = current.cells.findIndex(cell => cell.id === targetId);
    if (from < 0 || target < 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    moveCell(sourceId, target + (event.clientY > rect.top + rect.height / 2 ? 1 : 0) - (from < target ? 1 : 0));
  };

  const kernelText = useMemo(() => {
    if (kernelStatus === "busy") return "Running";
    if (kernelStatus === "loading-packages") return "Loading packages";
    if (kernelStatus === "starting") return "Starting kernel";
    if (kernelStatus === "restarting") return "Restarting";
    if (kernelStatus === "error") return "Kernel issue";
    if (kernelStatus === "ready") return getNotebookLanguage(notebook ?? createNotebook()) === "python" ? "Python 3 · Ready" : "JavaScript · Ready";
    return getNotebookLanguage(notebook ?? createNotebook()) === "python" ? "Python 3 · Not started" : "JavaScript · Ready";
  }, [kernelStatus, notebook]);

  const visibleSummaries = useMemo(() => {
    const filter = notebookFilter.trim().toLowerCase();
    return filter ? summaries.filter(item => `${item.title} ${item.folder}`.toLowerCase().includes(filter)) : summaries;
  }, [notebookFilter, summaries]);
  const folders = useMemo(() => [...new Set(visibleSummaries.map(item => item.folder))], [visibleSummaries]);
  const tabs = activeTabIds.map(id => summaries.find(item => item.id === id) ?? (notebook?.id === id ? { id, title: getNotebookTitle(notebook), folder: getNotebookFolder(notebook), updatedAt: "" } : null)).filter((item): item is NotebookSummary => Boolean(item));
  const workspaceStyle = { "--notebook-sidebar-width": `${sidebarWidth}px` } as CSSProperties;
  const activeFiles = notebook && filesNotebookId === notebook.id ? files : [];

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
        <button type="button" className="notebook-icon-button" title="Undo structural edit" aria-label="Undo structural edit" disabled={!structuralHistoryRef.current.length} onClick={undoStructure}><Undo2 size={15}/></button>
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
          <div className="notebook-cells" role="list" aria-label="Notebook cells">
            {notebook.cells.map((cell, index) => {
              const isCode = cell.cell_type === "code";
              const isSelected = selectedCellId === cell.id;
              const isRunning = runningCellId === cell.id;
              const isCodeCollapsed = collapsedCode.has(cell.id);
              const isOutputCollapsed = collapsedOutput.has(cell.id);
              return <article
                key={cell.id}
                className={`notebook-cell ${isSelected ? "is-selected" : ""} ${isRunning ? "is-running" : ""}`}
                data-notebook-cell={cell.id}
                role="listitem"
                tabIndex={0}
                draggable
                onClick={() => setSelectedCellId(cell.id)}
                onFocus={() => setSelectedCellId(cell.id)}
                onDragStart={event => beginCellDrag(event, cell.id)}
                onDragEnd={event => event.currentTarget.classList.remove("is-dragging")}
                onDragOver={event => event.preventDefault()}
                onDrop={event => dropCell(event, cell.id)}
                onKeyDown={event => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(item => item.id !== cell.id) }), true); }
                }}
              >
                <div className="notebook-cell-gutter" aria-label={isCode ? `Code cell ${index + 1}${cell.execution_count === null || cell.execution_count === undefined ? ", not run" : `, execution ${cell.execution_count}`}` : `${cell.cell_type} cell ${index + 1}`}>
                  {isCode ? <><button type="button" className="notebook-cell-run" title="Run cell (Shift+Enter)" aria-label={`Run cell ${index + 1}`} disabled={Boolean(runningCellId) || runningAll} onClick={event => { event.stopPropagation(); runCell(cell.id, true); }}>{isRunning ? <span className="notebook-cell-spinner"/> : <Play size={14}/>}</button><span className="notebook-execution-count">{cell.execution_count == null ? "[ ]" : `[${cell.execution_count}]`}</span></> : <span className="notebook-cell-type-icon">{cell.cell_type === "markdown" ? <FileText size={15}/> : <Code2 size={15}/>}</span>}
                </div>
                <div className="notebook-cell-body">
                  <div className="notebook-cell-toolbar">
                    <label><span className="sr-only">Cell {index + 1} type</span><select aria-label={`Cell ${index + 1} type`} value={cell.cell_type} onChange={event => changeCellType(cell.id, event.target.value as NotebookCellType)}><option value="code">Code</option><option value="markdown">Markdown</option><option value="raw">Raw</option></select></label>
                    {cell.cell_type === "markdown" && <button type="button" onClick={() => setEditingMarkdownId(value => value === cell.id ? "" : cell.id)}>{editingMarkdownId === cell.id ? "Preview" : "Edit"}</button>}
                    <button type="button" title="Insert code above" aria-label={`Insert code above cell ${index + 1}`} onClick={() => insertCellRelative(cell.id, "above", "code")}><Plus size={13}/><span>Above</span></button>
                    <button type="button" title="Insert code below" aria-label={`Insert code below cell ${index + 1}`} onClick={() => insertCellRelative(cell.id, "below", "code")}><Plus size={13}/><span>Below</span></button>
                    {isCode && <button type="button" title={isCodeCollapsed ? "Expand code" : "Collapse code"} aria-label={isCodeCollapsed ? "Expand code" : "Collapse code"} onClick={() => setCollapsedCode(current => { const next = new Set(current); if (isCodeCollapsed) next.delete(cell.id); else next.add(cell.id); return next; })}>{isCodeCollapsed ? <ChevronRight size={14}/> : <ChevronDown size={14}/>}<span>Code</span></button>}
                    <button type="button" aria-label={`Move cell ${index + 1} up`} title="Move up" disabled={index === 0} onClick={() => moveBy(cell.id, -1)}><ArrowUp size={14}/></button>
                    <button type="button" aria-label={`Move cell ${index + 1} down`} title="Move down" disabled={index === notebook.cells.length - 1} onClick={() => moveBy(cell.id, 1)}><ArrowDown size={14}/></button>
                    <button type="button" aria-label={`Duplicate cell ${index + 1}`} title="Duplicate cell" onClick={() => duplicateCell(cell.id)}><Copy size={14}/></button>
                    <button type="button" aria-label={`Copy cell ${index + 1}`} title="Copy cell" onClick={() => copyCell(cell.id)}><Clipboard size={14}/></button>
                    <button type="button" aria-label={`Delete cell ${index + 1}`} title="Delete cell" onClick={() => replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(item => item.id !== cell.id) }), true)}><Trash2 size={14}/></button>
                  </div>
                  {cell.cell_type === "markdown" && editingMarkdownId !== cell.id ? <div className="notebook-markdown-cell" onDoubleClick={() => setEditingMarkdownId(cell.id)} onClick={() => setSelectedCellId(cell.id)}><NotebookMarkdownPreview source={cell.source} attachments={cell.attachments}/><button type="button" className="notebook-markdown-edit" onClick={() => setEditingMarkdownId(cell.id)}>Double-click or edit to change text</button></div> : !isCodeCollapsed && <NotebookCodeEditor
                    value={cell.source}
                    label={`${cell.cell_type === "code" ? getNotebookLanguage(notebook) : "Markdown"} cell ${index + 1}`}
                    language={isCode ? getNotebookLanguage(notebook) : "markdown"}
                    readOnly={cell.cell_type === "raw"}
                    onChange={value => updateCellSource(cell.id, value)}
                    onRun={isCode ? () => runCell(cell.id) : undefined}
                    onRunAndAdvance={() => runCell(cell.id, true)}
                    onRunAndInsert={() => runCell(cell.id, false, true)}
                  />}
                  {isCode && (cell.outputs?.length ?? 0) > 0 && <section className="notebook-cell-output-region" aria-label={`Output for cell ${index + 1}`}>
                    <div className="notebook-output-toolbar"><button type="button" onClick={() => setCollapsedOutput(current => { const next = new Set(current); if (isOutputCollapsed) next.delete(cell.id); else next.add(cell.id); return next; })}>{isOutputCollapsed ? <ChevronRight size={13}/> : <ChevronDown size={13}/>} {isOutputCollapsed ? "Show output" : "Hide output"}</button><button type="button" onClick={() => { const text = (cell.outputs ?? []).map(outputText).join("\n"); void navigator.clipboard?.writeText(text).then(() => setNotice({ tone: "success", text: "Cell output copied." })).catch(() => setNotice({ tone: "error", text: "Clipboard access was not available." })); }}>Copy output</button><button type="button" onClick={() => updateCellById(cell.id, current => ({ ...current, outputs: [], execution_count: null }))}>Clear output</button></div>
                    {!isOutputCollapsed && <div className="notebook-cell-outputs">{cell.outputs?.map((output, outputIndex) => <NotebookOutputView key={`${cell.id}-output-${outputIndex}`} output={output}/>)}</div>}
                  </section>}
                  {cell.cell_type === "code" && !cell.outputs?.length && !isRunning && <button type="button" className="notebook-insert-below" onClick={() => addCell("code", index + 1)}><Plus size={13}/> Add code cell</button>}
                </div>
              </article>;
            })}
            <div className="notebook-add-cell-row"><button type="button" onClick={() => addCell("code")}><Plus size={15}/> Add code</button><button type="button" onClick={() => addCell("markdown")}><Plus size={15}/> Add text</button></div>
          </div>
          {!notebook.cells.length && <div className="notebook-empty-canvas"><BookOpenText size={28}/><strong>This notebook is empty</strong><span>Add a Python cell or a Markdown explanation to begin.</span><button type="button" className="notebook-command-button is-primary" onClick={() => addCell("code")}><Plus size={15}/> Add first code cell</button></div>}
        </div>
        <footer className="notebook-statusbar"><span><span className={`notebook-kernel-indicator is-${kernelStatus}`}/>{kernelText}</span><span>{notebook.cells.length} cells</span><span>Python 3.14 · Pyodide {"314.0.8"}</span><span>Shift+Enter runs · Ctrl/Cmd+Enter runs in place · Alt+Enter inserts below</span><span>Runs locally</span></footer>
      </main>
    </div>
    {kernelMounted && <NotebookKernelFrame key={notebook.id} ref={kernelRef} notebookId={notebook.id} files={activeFiles} onStatus={handleKernelStatus} onStream={handleKernelStream} onRestart={reason => {
      setRunningCellId(""); setRunningAll(false); setKernelDetail(reason);
    }}/>}
  </section>;
}
