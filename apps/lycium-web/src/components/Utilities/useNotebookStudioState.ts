import { useCallback, useEffect, useRef, useState } from "react";
import type { NotebookKernelHandle } from "./NotebookKernelFrame";
import type { NotebookKernelStatus } from "./notebookKernelSandbox";
import { copyNotebookAsNew, createCell, createNotebook, parseNotebook, type NotebookCell, type NotebookCellType, type NotebookDataFile, type NotebookDocument, type NotebookOutput } from "./notebookModel";
import { getNotebook, listNotebookFiles, listNotebooks, saveNotebook, type NotebookSummary } from "./notebookStorage";

const LEGACY_STORAGE_KEY = "lycium-notebook-studio-documents-v1";
const DEFAULT_PYTHON_NOTEBOOK: Array<[NotebookCellType, string]> = [
  ["markdown", "# Explore a reproducible dataset\n\nThis notebook combines Python, explanatory Markdown, tabular analysis, and a plot. Run the cells in order. The Python runtime and scientific packages download only when you first run code.\n\nThe sample models measurements from a normal distribution, $X \\sim \\mathcal{N}(100, 15^2)$."],
  ["code", "import numpy as np\nrng = np.random.default_rng(42)\ndata = rng.normal(100, 15, 1000)"],
  ["code", "import pandas as pd\ndf = pd.DataFrame({\"value\": data})\ndf.describe()"],
  ["code", "import matplotlib.pyplot as plt\nplt.hist(df[\"value\"], bins=20)\nplt.title(\"Distribution of sampled values\")\nplt.xlabel(\"Value\")\nplt.ylabel(\"Frequency\")\nplt.show()"],
];

export type Notice = { tone: "error" | "info" | "success"; text: string };
export type StarterKey = "blank" | "python" | "numpy" | "pandas" | "matplotlib" | "statistics" | "sympy" | "numerical";

export function createDefaultNotebook(): NotebookDocument {
  const notebook = createNotebook("Scientific data analysis", "python");
  notebook.cells = DEFAULT_PYTHON_NOTEBOOK.map(([type, source]) => createCell(type, source));
  return notebook;
}

export function outputText(output: NotebookOutput): string {
  if (output.output_type === "stream") return typeof output.text === "string" ? output.text : output.text.join("");
  if (output.output_type === "error") return `${output.ename}: ${output.evalue}\n${output.traceback.join("\n")}`;
  if (output.output_type === "unsupported") return JSON.stringify(output.original, null, 2);
  const plain = output.data["text/plain"];
  if (typeof plain === "string") return plain;
  if (Array.isArray(plain)) return plain.join("");
  return JSON.stringify(output.data, null, 2);
}

export function makeErrorOutput(error: unknown): NotebookOutput {
  const message = error instanceof Error ? error.message : String(error);
  return { output_type: "error", ename: "NotebookError", evalue: message.slice(0, 4000), traceback: [] };
}

export function cellWithOutputs(cell: NotebookCell, outputs: NotebookOutput[], executionCount: number): NotebookCell {
  return {
    ...cell,
    execution_count: executionCount,
    outputs: outputs.map(output => output.output_type === "execute_result" ? { ...output, execution_count: executionCount } : output),
  };
}

export function cleanFileName(value: string): string {
  return value.replace(/[\\/\0]/g, "_").trim().slice(0, 120) || "data-file";
}


export function useNotebookStudioState() {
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


  return { notebook, setNotebook, summaries, setSummaries, files, setFiles, filesNotebookId, setFilesNotebookId,
    isLoading, setIsLoading, storageAvailable, setStorageAvailable, saveState, setSaveState, notice, setNotice,
    sidebarOpen, setSidebarOpen, sidebarWidth, setSidebarWidth, resizingSidebar, setResizingSidebar,
    selectedCellId, setSelectedCellId, editingMarkdownId, setEditingMarkdownId, collapsedCode, setCollapsedCode,
    collapsedOutput, setCollapsedOutput, activeTabIds, setActiveTabIds, kernelMounted, setKernelMounted,
    kernelStatus, setKernelStatus, kernelDetail, setKernelDetail, runningCellId, setRunningCellId,
    runningAll, setRunningAll, packagePickerOpen, setPackagePickerOpen, selectedPackage, setSelectedPackage,
    notebookFilter, setNotebookFilter, starterChoice, setStarterChoice, documentRef, workspaceRef, kernelRef,
    fileInputRef, notebookInputRef, pendingOperationRef, cellClipboardRef, dragCellIdRef, streamOutputRef,
    requestCellRef, kernelStatusRef, kernelMountedRef, executionCountRef, revisionRef, dirtyRef,
    structuralHistoryRef, activeNotebookId, replaceCurrent, refreshSummaries };
}
