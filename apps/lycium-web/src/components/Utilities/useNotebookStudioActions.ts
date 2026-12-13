import { useCallback } from "react";
import type { DragEvent, KeyboardEvent } from "react";
import { copyNotebookAsNew, createStarterNotebook, getNotebookLanguage, getNotebookTitle, NOTEBOOK_FILE_LIMIT, NOTEBOOK_MAX_CELL_SOURCE, NOTEBOOK_MAX_PROJECT_FILES, NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT, parseNotebook, serializeNotebook, SUPPORTED_PYODIDE_PACKAGES, updateNotebookFolder, updateNotebookLanguage, type NotebookCellType, type NotebookDataFile, type NotebookDocument, type NotebookLanguage } from "./notebookModel";
import { createDefaultNotebook, cleanFileName } from "./useNotebookStudioState";
import type { useNotebookStudioState } from "./useNotebookStudioState";
import type { useNotebookStudioRuntime } from "./useNotebookStudioRuntime";
import { deleteNotebook, deleteNotebookFile, getNotebook, listNotebookFiles, listNotebooks, renameNotebookFile, saveNotebook, saveNotebookFile, type NotebookSummary } from "./notebookStorage";

type NotebookStudioState = ReturnType<typeof useNotebookStudioState>;
type NotebookStudioRuntime = ReturnType<typeof useNotebookStudioRuntime>;

export function useNotebookStudioActions(state: NotebookStudioState, runtime: NotebookStudioRuntime) {
  const { notebook, setNotebook, setSummaries, files, setFiles, filesNotebookId, storageAvailable, setSaveState,
    setNotice, setSelectedCellId, setEditingMarkdownId, setCollapsedCode, setCollapsedOutput, activeTabIds,
    setActiveTabIds, setKernelMounted, setKernelStatus, setKernelDetail, runningCellId, runningAll, setRunningCellId,
    setRunningAll, setPackagePickerOpen, selectedPackage, starterChoice,
    setStarterChoice, documentRef, kernelRef, pendingOperationRef, kernelStatusRef,
    kernelMountedRef, executionCountRef, revisionRef, dirtyRef, replaceCurrent, refreshSummaries,
    selectedCellId, dragCellIdRef } = state;
  const { updateCellById, addCell, runAll, moveCell, copyCell, pasteCell,
    undoStructure } = runtime;
  const activeFiles = notebook && filesNotebookId === notebook.id ? files : [];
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


  return { createAndOpen, openNotebook, closeTab, createNotebookFromChoice, importNotebookFile, exportNotebook,
    uploadDataFiles, removeDataFile, downloadDataFile, renameDataFile, saveManual, restartKernel, installPackage,
    updateCellSource, changeCellType, createNewFolder, deleteSavedNotebook, insertCellRelative, runRange,
    changeKernelLanguage, handleWorkspaceKeys, beginCellDrag, dropCell };
}
