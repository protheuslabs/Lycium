import { useCallback, type Dispatch, type SetStateAction } from "react";
import type { NotebookKernelStatus } from "./notebookKernelSandbox";
import {
  copyNotebookAsNew, createStarterNotebook, getNotebookTitle, NOTEBOOK_FILE_LIMIT, NOTEBOOK_MAX_CELL_SOURCE,
  NOTEBOOK_MAX_PROJECT_FILES, NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT, SUPPORTED_PYODIDE_PACKAGES,
  parseNotebook, serializeNotebook, updateNotebookFolder,
  type NotebookDataFile, type NotebookDocument,
} from "./notebookModel";
import {
  deleteNotebook, deleteNotebookFile, getNotebook, listNotebookFiles, listNotebooks, renameNotebookFile,
  saveNotebook, saveNotebookFile, type NotebookSummary,
} from "./notebookStorage";
import { cleanFileName, createDefaultNotebook } from "./notebookStudioHelpers";

export type NotebookNotice = { tone: "error" | "info" | "success"; text: string };
export type NotebookStarterKey = "blank" | "python" | "numpy" | "pandas" | "matplotlib" | "statistics" | "sympy" | "numerical";

type Options = {
  documentRef: { current: NotebookDocument | null };
  activeTabIds: string[];
  storageAvailable: boolean;
  filesNotebookId: string;
  activeFiles: NotebookDataFile[];
  runningAll: boolean;
  runningCellId: string;
  kernelStatusRef: { current: string };
  executionCountRef: { current: number };
  revisionRef: { current: number };
  dirtyRef: { current: boolean };
  pendingOperationRef: { current: (() => void) | null };
  starterChoice: NotebookStarterKey;
  selectedPackage: string;
  setPackagePickerOpen: Dispatch<SetStateAction<boolean>>;
  kernelRef: { current: { restart: (reason?: string) => void; installPackage: (name: string) => void } | null };
  kernelMountedRef: { current: boolean };
  runAll: (ids?: string[]) => Promise<void>;
  updateCellById: (id: string, transform: (cell: import("./notebookModel").NotebookCell) => import("./notebookModel").NotebookCell, structural?: boolean) => void;
  replaceCurrent: (update: (current: NotebookDocument) => NotebookDocument) => void;
  setNotebook: Dispatch<SetStateAction<NotebookDocument | null>>;
  setNotice: Dispatch<SetStateAction<NotebookNotice | null>>;
  setSaveState: Dispatch<SetStateAction<"saved" | "saving" | "dirty" | "error">>;
  setActiveTabIds: Dispatch<SetStateAction<string[]>>;
  setSelectedCellId: Dispatch<SetStateAction<string>>;
  setEditingMarkdownId: Dispatch<SetStateAction<string>>;
  setCollapsedCode: Dispatch<SetStateAction<Set<string>>>;
  setCollapsedOutput: Dispatch<SetStateAction<Set<string>>>;
  setRunningCellId: Dispatch<SetStateAction<string>>;
  setRunningAll: Dispatch<SetStateAction<boolean>>;
  setKernelMounted: Dispatch<SetStateAction<boolean>>;
  setKernelStatus: Dispatch<SetStateAction<NotebookKernelStatus>>;
  setKernelDetail: Dispatch<SetStateAction<string>>;
  setFiles: Dispatch<SetStateAction<NotebookDataFile[]>>;
  setSummaries: Dispatch<SetStateAction<NotebookSummary[]>>;
  setStarterChoice: Dispatch<SetStateAction<NotebookStarterKey>>;
  refreshSummaries: () => Promise<void>;
};

export function useNotebookStudioFiles(options: Options) {
  const {
    documentRef, activeTabIds, storageAvailable, filesNotebookId, activeFiles, runningAll, runningCellId, kernelStatusRef,
    executionCountRef, revisionRef, dirtyRef, pendingOperationRef, starterChoice, selectedPackage,
    setNotebook, setNotice, setSaveState, setActiveTabIds, setSelectedCellId, setEditingMarkdownId,
    setCollapsedCode, setCollapsedOutput, setRunningCellId, setRunningAll, setKernelMounted, setKernelStatus,
    setKernelDetail, setFiles, setSummaries, setStarterChoice, setPackagePickerOpen, refreshSummaries,
  } = options;

  const createAndOpen = useCallback(async (next: NotebookDocument): Promise<boolean> => {
    try {
      if (documentRef.current && dirtyRef.current && storageAvailable) await saveNotebook(documentRef.current);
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
      setCollapsedCode(new Set());
      setCollapsedOutput(new Set());
      pendingOperationRef.current = null;
      setRunningCellId("");
      setRunningAll(false);
      setKernelMounted(false);
      setKernelStatus("idle");
      setKernelDetail("Python runtime loads on first execution");
      await refreshSummaries();
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: `Could not save the new notebook. ${String(error)}` });
      return false;
    }
  }, [dirtyRef, documentRef, executionCountRef, pendingOperationRef, refreshSummaries, revisionRef, setActiveTabIds, setCollapsedCode, setCollapsedOutput, setEditingMarkdownId, setKernelDetail, setKernelMounted, setKernelStatus, setNotice, setNotebook, setRunningAll, setRunningCellId, setSaveState, setSelectedCellId, storageAvailable]);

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
      setCollapsedCode(new Set());
      setCollapsedOutput(new Set());
      pendingOperationRef.current = null;
      setRunningCellId("");
      setRunningAll(false);
      setKernelMounted(false);
      setKernelStatus("idle");
      setKernelDetail("Kernel is isolated per active notebook");
    } catch (error) {
      setNotice({ tone: "error", text: `Could not open this notebook: ${String(error)}` });
    }
  }, [documentRef, dirtyRef, executionCountRef, pendingOperationRef, revisionRef, setActiveTabIds, setCollapsedCode, setCollapsedOutput, setEditingMarkdownId, setKernelDetail, setKernelMounted, setKernelStatus, setNotice, setNotebook, setRunningAll, setRunningCellId, setSaveState, setSelectedCellId, storageAvailable]);

  const closeTab = useCallback(async (id: string) => {
    const next = activeTabIds.filter(item => item !== id);
    if (!next.length) return;
    setActiveTabIds(() => next);
    if (documentRef.current?.id === id) await openNotebook(next[next.length - 1]!);
  }, [activeTabIds, documentRef, openNotebook, setActiveTabIds]);

  const createNotebookFromChoice = useCallback(() => {
    void createAndOpen(createStarterNotebook(starterChoice));
    setStarterChoice("blank");
  }, [createAndOpen, setStarterChoice, starterChoice]);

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
    } catch (error) {
      setNotice({ tone: "error", text: `Could not import notebook: ${String(error)}` });
    }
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
  }, [documentRef]);

  const restartKernel = useCallback((runAllAfter = false) => {
    if (!options.kernelMountedRef.current) {
      setKernelMounted(true);
      if (runAllAfter) pendingOperationRef.current = () => { void options.runAll(); };
      return;
    }
    if (runAllAfter) pendingOperationRef.current = () => { void options.runAll(); };
    options.kernelRef.current?.restart("Kernel restarted; Python variables and imports in memory were cleared.");
  }, [options, pendingOperationRef, setKernelMounted]);

  const installPackage = useCallback(() => {
    if (!(SUPPORTED_PYODIDE_PACKAGES as readonly string[]).includes(selectedPackage)) return;
    if (!options.kernelMountedRef.current) {
      pendingOperationRef.current = () => options.kernelRef.current?.installPackage(selectedPackage);
      setKernelMounted(true);
    } else if (kernelStatusRef.current === "idle" || kernelStatusRef.current === "ready") {
      options.kernelRef.current?.installPackage(selectedPackage);
    } else setNotice({ tone: "info", text: "Wait for the current cell to finish before loading another package." });
    setPackagePickerOpen(false);
  }, [kernelStatusRef, options, pendingOperationRef, selectedPackage, setKernelMounted, setNotice, setPackagePickerOpen]);

  const updateCellSource = useCallback((cellId: string, source: string) => {
    if (source.length > NOTEBOOK_MAX_CELL_SOURCE) {
      setNotice({ tone: "error", text: "A cell is limited to 500,000 characters." });
      return;
    }
    options.updateCellById(cellId, cell => ({ ...cell, source, ...(cell.cell_type === "code" ? { outputs: [], execution_count: null } : {}) }));
  }, [options, setNotice]);

  const changeCellType = useCallback((cellId: string, type: import("./notebookModel").NotebookCellType) => {
    options.updateCellById(cellId, cell => ({ ...cell, cell_type: type, ...(type === "code" ? { outputs: [], execution_count: null } : { outputs: undefined, execution_count: undefined }) }), true);
    setEditingMarkdownId(type === "markdown" ? cellId : "");
  }, [options, setEditingMarkdownId]);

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
      try {
        await saveNotebookFile(current.id, file, name);
        totalBytes = totalBytes - previousSize + file.size;
        trackedFiles.set(name, file.size);
      } catch (error) { setNotice({ tone: "error", text: `Could not store ${name}: ${String(error)}` }); }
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
  }, [dirtyRef, documentRef, exportNotebook, refreshSummaries, revisionRef, setNotice, setSaveState, storageAvailable]);

  const createNewFolder = () => {
    const proposed = window.prompt("New notebook folder name", "Course project");
    if (proposed?.trim()) options.replaceCurrent(current => updateNotebookFolder(current, proposed.trim()));
  };

  const deleteSavedNotebook = async (summary: NotebookSummary) => {
    if (!window.confirm(`Delete “${summary.title}” and its project files? This cannot be undone.`)) return;
    try {
      await deleteNotebook(summary.id);
      setActiveTabIds(current => current.filter(id => id !== summary.id));
      const remaining = await listNotebooks();
      setSummaries(remaining);
      if (documentRef.current?.id === summary.id) {
        const next = remaining[0] ? await getNotebook(remaining[0].id) : await saveNotebook(createDefaultNotebook());
        if (next) {
          documentRef.current = next;
          setNotebook(next);
          dirtyRef.current = false;
          revisionRef.current += 1;
          executionCountRef.current = Math.max(0, ...next.cells.map(cell => cell.execution_count ?? 0));
          setActiveTabIds(() => [next.id]);
          setSelectedCellId(next.cells[0]?.id ?? "");
          setKernelMounted(false);
        }
      }
    } catch (error) { setNotice({ tone: "error", text: `Could not delete notebook: ${String(error)}` }); }
  };

  return { openNotebook, closeTab, createNotebookFromChoice, importNotebookFile, exportNotebook, uploadDataFiles, removeDataFile, downloadDataFile, renameDataFile, saveManual, createNewFolder, deleteSavedNotebook, restartKernel, installPackage, updateCellSource, changeCellType };
}
