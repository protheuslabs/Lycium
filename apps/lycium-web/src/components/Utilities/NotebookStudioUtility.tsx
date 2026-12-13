"use client";

import {
  ArrowDown, ArrowUp, BookOpenText, Check, ChevronDown, ChevronRight, Clipboard, Code2, Copy, Download,
  FilePlus2, FileText, Folder, FolderOpen, PackagePlus, PanelLeftClose, PanelLeftOpen, Play, Plus,
  RotateCcw, Save, Scissors, Search, Square, Trash2, Undo2, Upload, X,
} from "lucide-react";
import { NotebookCodeEditor } from "./NotebookCodeEditor";
import { NotebookMarkdownPreview } from "./NotebookMarkdownPreview";
import { NotebookOutputView } from "./NotebookOutputView";
import { NotebookKernelFrame } from "./NotebookKernelFrame";
import { useNotebookStudioController } from "./useNotebookStudioController";
import { outputText, type StarterKey } from "./useNotebookStudioState";
import { getNotebookFolder, getNotebookLanguage, getNotebookTitle, SUPPORTED_PYODIDE_PACKAGES, updateNotebookFolder, updateNotebookTitle, type NotebookCellType, type NotebookLanguage } from "./notebookModel";
import "./notebookStudio.css";

export function NotebookStudioUtility() {
  const { notebook, isLoading, sidebarOpen, setSidebarOpen, replaceCurrent, saveState, kernelDetail, saveManual,
    exportNotebook, notebookInputRef, importNotebookFile, starterChoice, setStarterChoice, createNotebookFromChoice,
    addCell, selectedCellId, copyCell, pasteCell, structuralHistoryRef, undoStructure, runningAll, runningCellId,
    runRange, runAll, replaceCurrent: updateCurrent, kernelRef, restartKernel, kernelStatus, setPackagePickerOpen,
    packagePickerOpen, selectedPackage, setSelectedPackage, installPackage, notice, setNotice, workspaceRef,
    workspaceStyle, createNewFolder, notebookFilter, setNotebookFilter, folders, visibleSummaries, openNotebook,
    deleteSavedNotebook, fileInputRef, activeFiles, uploadDataFiles, downloadDataFile, renameDataFile,
    removeDataFile, setResizingSidebar, sidebarWidth, setSidebarWidth, tabs, closeTab,
    handleWorkspaceKeys, collapsedCode, setCollapsedCode, editingMarkdownId, setEditingMarkdownId,
    setSelectedCellId, beginCellDrag, dropCell, changeCellType, insertCellRelative, moveBy, duplicateCell,
    updateCellSource, collapsedOutput, setCollapsedOutput, runCell, updateCellById, handleKernelStatus,
    handleKernelStream, kernelMounted, kernelText, documentRef, changeKernelLanguage,
    setRunningCellId, setRunningAll, setKernelDetail } = useNotebookStudioController();
  const structuralHistory = structuralHistoryRef.current;
  if (isLoading || !notebook) return <section className="notebook-studio notebook-studio-loading" aria-label="Notebook Studio" aria-busy="true"><BookOpenText size={20}/><span>Opening your notebooks…</span></section>;

  return <section className="notebook-studio" aria-label="Notebook Studio">
    <header className="notebook-projectbar">
      <button type="button" className="notebook-icon-button" aria-label={sidebarOpen ? "Hide file browser" : "Show file browser"} title={sidebarOpen ? "Hide file browser" : "Show file browser"} onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <PanelLeftClose size={17}/> : <PanelLeftOpen size={17}/>}</button>
      <BookOpenText size={18} aria-hidden="true" className="notebook-project-icon"/>
      <label className="notebook-title-field"><span className="sr-only">Notebook title</span><input aria-label="Notebook title" value={getNotebookTitle(notebook)} maxLength={160} onChange={event => updateCurrent(current => updateNotebookTitle(current, event.target.value))}/></label>
      <label className="notebook-folder-field"><Folder size={14}/><span className="sr-only">Notebook folder</span><input aria-label="Notebook folder" value={getNotebookFolder(notebook)} maxLength={80} onChange={event => updateCurrent(current => updateNotebookFolder(current, event.target.value))} onBlur={() => { if (!getNotebookFolder(documentRef.current ?? notebook).trim()) updateCurrent(current => updateNotebookFolder(current, "My notebooks")); }}/></label>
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
        <button type="button" className="notebook-icon-button" title="Undo structural edit" aria-label="Undo structural edit" disabled={!structuralHistory.length} onClick={undoStructure}><Undo2 size={15}/></button>
      </div>
      <div className="notebook-command-group notebook-execution-actions">
        <button type="button" className="notebook-command-button" disabled={runningAll || Boolean(runningCellId)} onClick={() => runRange("above")}>Run above</button>
        <button type="button" className="notebook-command-button is-primary" disabled={runningAll || Boolean(runningCellId)} onClick={() => void runAll()}><Play size={15}/> Run all</button>
        <button type="button" className="notebook-command-button" disabled={runningAll || Boolean(runningCellId)} onClick={() => runRange("below")}>Run below</button>
        <button type="button" className="notebook-icon-button" title="Clear all cell outputs" aria-label="Clear all outputs" disabled={!notebook.cells.some(cell => cell.outputs?.length)} onClick={() => updateCurrent(current => ({ ...current, cells: current.cells.map(cell => cell.cell_type === "code" ? { ...cell, outputs: [], execution_count: null } : cell) }))}><Trash2 size={15}/></button>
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
