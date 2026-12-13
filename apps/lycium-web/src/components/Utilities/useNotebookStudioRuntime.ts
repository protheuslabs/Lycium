import { useCallback } from "react";
import { NOTEBOOK_MAX_STREAM_CHARS, type NotebookKernelStatus } from "./notebookKernelSandbox";
import { createCell, getNotebookLanguage, NOTEBOOK_MAX_CELLS, type NotebookCell, type NotebookCellType } from "./notebookModel";
import { cellWithOutputs, makeErrorOutput } from "./useNotebookStudioState";
import type { useNotebookStudioState } from "./useNotebookStudioState";

type NotebookStudioState = ReturnType<typeof useNotebookStudioState>;

export function useNotebookStudioRuntime(state: NotebookStudioState) {
  const { setNotebook, setKernelStatus, setKernelDetail, setSelectedCellId, setSaveState, setNotice,
    setKernelMounted, setRunningCellId, setRunningAll, setEditingMarkdownId, documentRef, kernelRef, pendingOperationRef,
    cellClipboardRef, streamOutputRef, requestCellRef, kernelStatusRef, kernelMountedRef,
    executionCountRef, revisionRef, dirtyRef, structuralHistoryRef, replaceCurrent } = state;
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


  return { handleKernelStatus, updateCellById, handleKernelStream, ensureKernel, executeCell, addCell,
    runCell, runAll, moveCell, moveBy, copyCell, pasteCell, duplicateCell, undoStructure };
}
