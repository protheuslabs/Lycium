import type { Dispatch, DragEvent, SetStateAction } from "react";
import { ArrowDown, ArrowUp, BookOpenText, ChevronDown, ChevronRight, Clipboard, Code2, Copy, FileText, Play, Plus, Trash2 } from "lucide-react";
import { getNotebookLanguage, type NotebookCell, type NotebookCellType, type NotebookDocument } from "./notebookModel";
import { NotebookCodeEditor } from "./NotebookCodeEditor";
import { NotebookMarkdownPreview } from "./NotebookMarkdownPreview";
import { NotebookOutputView } from "./NotebookOutputView";
import type { NotebookOutput } from "./notebookModel";

export function NotebookStudioCells({
  notebook, selectedCellId, runningCellId, runningAll, collapsedCode, collapsedOutput, editingMarkdownId,
  setSelectedCellId, beginCellDrag, dropCell, deleteCell, runCell, changeCellType, setEditingMarkdownId,
  insertCellRelative, setCollapsedCode, moveBy, duplicateCell, copyCell, updateCellSource, setCollapsedOutput,
  outputText, setNotice, updateCellById, addCell,
}: {
  notebook: NotebookDocument;
  selectedCellId: string;
  runningCellId: string;
  runningAll: boolean;
  collapsedCode: Set<string>;
  collapsedOutput: Set<string>;
  editingMarkdownId: string;
  setSelectedCellId: Dispatch<SetStateAction<string>>;
  beginCellDrag: (event: DragEvent<HTMLElement>, id: string) => void;
  dropCell: (event: DragEvent<HTMLElement>, targetId: string) => void;
  deleteCell: (id: string) => void;
  runCell: (id: string, advance?: boolean, insertBelow?: boolean) => void;
  changeCellType: (id: string, type: NotebookCellType) => void;
  setEditingMarkdownId: Dispatch<SetStateAction<string>>;
  insertCellRelative: (id: string, direction: "above" | "below", type: NotebookCellType) => void;
  setCollapsedCode: Dispatch<SetStateAction<Set<string>>>;
  moveBy: (id: string, delta: number) => void;
  duplicateCell: (id: string) => void;
  copyCell: (id: string) => void;
  updateCellSource: (id: string, source: string) => void;
  setCollapsedOutput: Dispatch<SetStateAction<Set<string>>>;
  outputText: (output: NotebookOutput) => string;
  setNotice: (notice: { tone: "error" | "info" | "success"; text: string }) => void;
  updateCellById: (id: string, update: (cell: NotebookCell) => NotebookCell) => void;
  addCell: (type: NotebookCellType, index?: number) => void;
}) {
  return <div className="notebook-cells" role="list" aria-label="Notebook cells">
    {notebook.cells.map((cell, index) => {
      const isCode = cell.cell_type === "code";
      const isSelected = selectedCellId === cell.id;
      const isRunning = runningCellId === cell.id;
      const isCodeCollapsed = collapsedCode.has(cell.id);
      const isOutputCollapsed = collapsedOutput.has(cell.id);
      return <article key={cell.id} className={`notebook-cell ${isSelected ? "is-selected" : ""} ${isRunning ? "is-running" : ""}`} data-notebook-cell={cell.id} role="listitem" tabIndex={0} draggable
        onClick={() => setSelectedCellId(cell.id)} onFocus={() => setSelectedCellId(cell.id)}
        onDragStart={event => beginCellDrag(event, cell.id)} onDragEnd={event => event.currentTarget.classList.remove("is-dragging")}
        onDragOver={event => event.preventDefault()} onDrop={event => dropCell(event, cell.id)}
        onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Delete" || event.key === "Backspace")) { event.preventDefault(); deleteCell(cell.id); } }}>
        <div className="notebook-cell-gutter" aria-label={isCode ? `Code cell ${index + 1}${cell.execution_count == null ? ", not run" : `, execution ${cell.execution_count}`}` : `${cell.cell_type} cell ${index + 1}`}>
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
            <button type="button" aria-label={`Delete cell ${index + 1}`} title="Delete cell" onClick={() => deleteCell(cell.id)}><Trash2 size={14}/></button>
          </div>
          {cell.cell_type === "markdown" && editingMarkdownId !== cell.id ? <div className="notebook-markdown-cell" onDoubleClick={() => setEditingMarkdownId(cell.id)} onClick={() => setSelectedCellId(cell.id)}><NotebookMarkdownPreview source={cell.source} attachments={cell.attachments}/><button type="button" className="notebook-markdown-edit" onClick={() => setEditingMarkdownId(cell.id)}>Double-click or edit to change text</button></div> : !isCodeCollapsed && <NotebookCodeEditor value={cell.source} label={`${isCode ? getNotebookLanguage(notebook) : "Markdown"} cell ${index + 1}`} language={isCode ? getNotebookLanguage(notebook) : "markdown"} readOnly={cell.cell_type === "raw"} onChange={value => updateCellSource(cell.id, value)} onRun={isCode ? () => runCell(cell.id) : undefined} onRunAndAdvance={() => runCell(cell.id, true)} onRunAndInsert={() => runCell(cell.id, false, true)}/>}
          {isCode && (cell.outputs?.length ?? 0) > 0 && <section className="notebook-cell-output-region" aria-label={`Output for cell ${index + 1}`}>
            <div className="notebook-output-toolbar"><button type="button" onClick={() => setCollapsedOutput(current => { const next = new Set(current); if (isOutputCollapsed) next.delete(cell.id); else next.add(cell.id); return next; })}>{isOutputCollapsed ? <ChevronRight size={13}/> : <ChevronDown size={13}/>} {isOutputCollapsed ? "Show output" : "Hide output"}</button><button type="button" onClick={() => { const text = (cell.outputs ?? []).map(outputText).join("\n"); void navigator.clipboard?.writeText(text).then(() => setNotice({ tone: "success", text: "Cell output copied." })).catch(() => setNotice({ tone: "error", text: "Clipboard access was not available." })); }}>Copy output</button><button type="button" onClick={() => updateCellById(cell.id, current => ({ ...current, outputs: [], execution_count: null }))}>Clear output</button></div>
            {!isOutputCollapsed && <div className="notebook-cell-outputs">{cell.outputs?.map((output, outputIndex) => <NotebookOutputView key={`${cell.id}-output-${outputIndex}`} output={output}/>)}</div>}
          </section>}
          {isCode && !cell.outputs?.length && !isRunning && <button type="button" className="notebook-insert-below" onClick={() => addCell("code", index + 1)}><Plus size={13}/> Add code cell</button>}
        </div>
      </article>;
    })}
    <div className="notebook-add-cell-row"><button type="button" onClick={() => addCell("code")}><Plus size={15}/> Add code</button><button type="button" onClick={() => addCell("markdown")}><Plus size={15}/> Add text</button></div>
    {!notebook.cells.length && <div className="notebook-empty-canvas"><BookOpenText size={28}/><strong>This notebook is empty</strong><span>Add a Python cell or a Markdown explanation to begin.</span><button type="button" className="notebook-command-button is-primary" onClick={() => addCell("code")}><Plus size={15}/> Add first code cell</button></div>}
  </div>;
}
