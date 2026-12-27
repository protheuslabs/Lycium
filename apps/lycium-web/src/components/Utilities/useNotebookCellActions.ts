import { useCallback, type Dispatch, type DragEvent, type KeyboardEvent, type SetStateAction } from "react";
import { createCell, type NotebookCell, type NotebookCellType, type NotebookDocument } from "./notebookModel";
import { NOTEBOOK_MAX_CELLS, restoreNotebookStructure } from "./notebookModel";

type Options = {
  documentRef: { current: NotebookDocument | null };
  cellClipboardRef: { current: NotebookCell | null };
  structuralHistoryRef: { current: NotebookDocument[] };
  revisionRef: { current: number };
  dirtyRef: { current: boolean };
  selectedCellId: string;
  dragCellIdRef: { current: string | null };
  replaceCurrent: (update: (current: NotebookDocument) => NotebookDocument, structural?: boolean) => void;
  setNotebook: Dispatch<SetStateAction<NotebookDocument | null>>;
  setNotice: Dispatch<SetStateAction<{ tone: "error" | "info" | "success"; text: string } | null>>;
  setSaveState: Dispatch<SetStateAction<"saved" | "saving" | "dirty" | "error">>;
  setSelectedCellId: Dispatch<SetStateAction<string>>;
  setEditingMarkdownId: Dispatch<SetStateAction<string>>;
};

export function useNotebookCellActions({
  documentRef, cellClipboardRef, structuralHistoryRef, revisionRef, dirtyRef, selectedCellId, dragCellIdRef,
  replaceCurrent, setNotebook, setNotice, setSaveState, setSelectedCellId, setEditingMarkdownId,
}: Options) {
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
  }, [documentRef, replaceCurrent, setEditingMarkdownId, setNotice, setSelectedCellId]);

  const moveCell = useCallback((cellId: string, targetIndex: number) => {
    replaceCurrent(current => {
      const from = current.cells.findIndex(cell => cell.id === cellId);
      if (from < 0 || targetIndex < 0 || targetIndex >= current.cells.length || from === targetIndex) return current;
      const cells = [...current.cells];
      const [moved] = cells.splice(from, 1);
      cells.splice(targetIndex, 0, moved!);
      return { ...current, cells };
    }, true);
  }, [replaceCurrent]);

  const moveBy = useCallback((cellId: string, delta: number) => {
    const index = documentRef.current?.cells.findIndex(cell => cell.id === cellId) ?? -1;
    if (index >= 0) moveCell(cellId, index + delta);
  }, [documentRef, moveCell]);

  const copyCell = useCallback((cellId: string, cut = false) => {
    const cell = documentRef.current?.cells.find(item => item.id === cellId);
    if (!cell) return;
    cellClipboardRef.current = structuredClone(cell);
    try { void navigator.clipboard?.writeText(JSON.stringify(cell)); } catch { /* use the in-app cell clipboard */ }
    if (cut) replaceCurrent(doc => ({ ...doc, cells: doc.cells.filter(item => item.id !== cellId) }), true);
  }, [cellClipboardRef, documentRef, replaceCurrent]);

  const pasteCell = useCallback((index?: number) => {
    const current = documentRef.current;
    const clip = cellClipboardRef.current;
    if (!current || !clip) { setNotice({ tone: "info", text: "Copy or cut a cell first. Cell clipboard contents stay in this browser tab." }); return; }
    if (current.cells.length >= NOTEBOOK_MAX_CELLS) { setNotice({ tone: "error", text: `Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.` }); return; }
    const pasted = { ...structuredClone(clip), id: createCell().id };
    replaceCurrent(doc => { const cells = [...doc.cells]; cells.splice(Math.max(0, Math.min(index ?? cells.length, cells.length)), 0, pasted); return { ...doc, cells }; }, true);
    setSelectedCellId(pasted.id);
  }, [cellClipboardRef, documentRef, replaceCurrent, setNotice, setSelectedCellId]);

  const duplicateCell = useCallback((id: string) => {
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === id) ?? -1;
    if (index < 0 || !current) return;
    if (current.cells.length >= NOTEBOOK_MAX_CELLS) { setNotice({ tone: "error", text: `Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.` }); return; }
    const duplicate = { ...structuredClone(current.cells[index]!), id: createCell().id };
    replaceCurrent(doc => { const cells = [...doc.cells]; cells.splice(index + 1, 0, duplicate); return { ...doc, cells }; }, true);
    setSelectedCellId(duplicate.id);
  }, [documentRef, replaceCurrent, setNotice, setSelectedCellId]);

  const undoStructure = useCallback(() => {
    const current = documentRef.current;
    if (!current) return;
    const index = structuralHistoryRef.current.map(entry => entry.id).lastIndexOf(current.id);
    if (index < 0) return;
    const prior = structuralHistoryRef.current.splice(index, 1)[0]!;
    const next = restoreNotebookStructure(current, prior);
    documentRef.current = next;
    setNotebook(next);
    revisionRef.current += 1;
    dirtyRef.current = true;
    setSaveState("dirty");
    setSelectedCellId(next.cells[0]?.id ?? "");
  }, [dirtyRef, documentRef, revisionRef, setNotebook, setSaveState, setSelectedCellId, structuralHistoryRef]);

  const insertCellRelative = useCallback((cellId: string, direction: "above" | "below", type: NotebookCellType) => {
    const index = documentRef.current?.cells.findIndex(cell => cell.id === cellId) ?? -1;
    if (index >= 0) addCell(type, index + (direction === "below" ? 1 : 0));
  }, [addCell, documentRef]);

  const handleWorkspaceKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".cm-content,input,textarea,select,button,[contenteditable='true']")) return;
    const current = documentRef.current;
    const index = current?.cells.findIndex(cell => cell.id === selectedCellId) ?? -1;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") { event.preventDefault(); copyCell(selectedCellId); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "x") { event.preventDefault(); copyCell(selectedCellId, true); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "v") { event.preventDefault(); pasteCell(index < 0 ? undefined : index + 1); }
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undoStructure(); }
    else if (event.key === "ArrowDown" && current && index >= 0 && index < current.cells.length - 1) { event.preventDefault(); setSelectedCellId(current.cells[index + 1]!.id); }
    else if (event.key === "ArrowUp" && current && index > 0) { event.preventDefault(); setSelectedCellId(current.cells[index - 1]!.id); }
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

  return { addCell, moveBy, copyCell, pasteCell, duplicateCell, undoStructure, insertCellRelative, handleWorkspaceKeys, beginCellDrag, dropCell };
}
