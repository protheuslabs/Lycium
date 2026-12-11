"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Download, FilePlus2, Play, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import "./notebookStudio.css";

type NotebookCell = { id: string; type: "code" | "markdown"; source: string; output?: string; status?: "idle" | "running" | "error" };
type NotebookDocument = { format: "lycium-notebook"; version: 1; title: string; cells: NotebookCell[] };
const STORE_KEY = "lycium-notebook-studio-documents-v1";
const createCell = (type: NotebookCell["type"]): NotebookCell => ({ id: crypto.randomUUID(), type, source: type === "code" ? "const values = [2, 4, 6, 8];\nvalues.reduce((sum, value) => sum + value, 0) / values.length" : "## New section\n\nWrite your explanation in Markdown." });
const starter: NotebookDocument = { format: "lycium-notebook", version: 1, title: "Getting started with data", cells: [
  { id: "intro", type: "markdown", source: "# Explore data with JavaScript\n\nA notebook combines **explanatory text**, executable code, and the results of each calculation. Run the cell to calculate the mean." },
  { id: "mean", type: "code", source: "const values = [2, 4, 6, 8];\nvalues.reduce((sum, value) => sum + value, 0) / values.length" },
  { id: "next", type: "markdown", source: "The mean is the sum divided by the number of observations. Add cells to continue the analysis." },
] };
function parseNotebook(value: unknown): NotebookDocument {
  if (!value || typeof value !== "object") throw new Error("Invalid notebook");
  const doc = value as Partial<NotebookDocument>;
  if (doc.format !== "lycium-notebook" || doc.version !== 1 || typeof doc.title !== "string" || !Array.isArray(doc.cells)) throw new Error("Unsupported notebook format");
  return { format: "lycium-notebook", version: 1, title: doc.title.slice(0, 160), cells: doc.cells.map(cell => {
    if (!cell || typeof cell.id !== "string" || (cell.type !== "code" && cell.type !== "markdown") || typeof cell.source !== "string") throw new Error("Invalid notebook cell");
    return { id: cell.id, type: cell.type, source: cell.source.slice(0, 100_000) };
  }) };
}
function executeIsolated(source: string, timeout = 2500): Promise<string> {
  const token = crypto.randomUUID();
  return new Promise(resolve => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0";
    const listener = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.data?.token !== token) return;
      window.removeEventListener("message", listener); clearTimeout(timer); frame.remove();
      resolve(event.data.error ? "Error: " + event.data.error : event.data.output);
    };
    const timer = window.setTimeout(() => { window.removeEventListener("message", listener); frame.remove(); resolve("Error: Execution timed out after 2.5 seconds."); }, timeout);
    window.addEventListener("message", listener);
    frame.srcdoc = `<script>addEventListener("message",async e=>{if(e.data.token!==${JSON.stringify(token)})return;try{let v=await (async()=>{ ${source}\n })();let out=typeof v==="undefined"?"":typeof v==="string"?v:JSON.stringify(v,null,2);parent.postMessage({token:${JSON.stringify(token)},output:out??String(v)},"*")}catch(x){parent.postMessage({token:${JSON.stringify(token)},error:String(x?.message??x)},"*")}})<\/script>`;
    document.body.appendChild(frame);
    frame.contentWindow?.postMessage({ token }, "*");
  });
}

export function NotebookStudioUtility() {
  const [notebook, setNotebook] = useState<NotebookDocument>(starter);
  const [saved, setSaved] = useState(true);
  const [running, setRunning] = useState(false);
  const [selectedId, setSelectedId] = useState(starter.cells[0].id);
  const fileRef = useRef<HTMLInputElement>(null);
  const documentRef = useRef<NotebookDocument>(notebook);
  documentRef.current = notebook;
  useEffect(() => {
    try { const list = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); if (Array.isArray(list) && list[0]) { const restored = parseNotebook(list[0]); setNotebook(restored); setSelectedId(restored.cells[0]?.id ?? ""); } } catch { /* use starter notebook */ }
  }, []);
  const commit = (next: NotebookDocument) => { setNotebook(next); setSaved(false); };
  const save = () => { try { const current = documentRef.current; const existing = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); const rest = Array.isArray(existing) ? existing.slice(1).filter((item: NotebookDocument) => item.title !== current.title) : []; localStorage.setItem(STORE_KEY, JSON.stringify([current, ...rest])); setSaved(true); } catch { setSaved(false); } };
  const updateCell = (id: string, patch: Partial<NotebookCell>) => commit({ ...notebook, cells: notebook.cells.map(cell => cell.id === id ? { ...cell, ...patch } : cell) });
  const runCell = async (id: string) => { const cell = notebook.cells.find(item => item.id === id); if (!cell || cell.type !== "code") return; setRunning(true); updateCell(id, { status: "running", output: undefined }); const output = await executeIsolated(cell.source); updateCell(id, { status: output.startsWith("Error:") ? "error" : "idle", output }); setRunning(false); };
  const runAll = async () => { for (const cell of notebook.cells) if (cell.type === "code") await runCell(cell.id); };
  const moveCell = (id: string, delta: number) => { const index = notebook.cells.findIndex(cell => cell.id === id), target = index + delta; if (target < 0 || target >= notebook.cells.length) return; const cells = [...notebook.cells]; [cells[index], cells[target]] = [cells[target], cells[index]]; commit({ ...notebook, cells }); };
  const addCell = (type: NotebookCell["type"], index = notebook.cells.length) => { const cells = [...notebook.cells]; const cell = createCell(type); cells.splice(index, 0, cell); commit({ ...notebook, cells }); setSelectedId(cell.id); };
  const exportNotebook = () => { const blob = new Blob([JSON.stringify(notebook, null, 2)], { type: "application/json" }); const href = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = href; anchor.download = `${notebook.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "notebook"}.lynotebook.json`; anchor.click(); URL.revokeObjectURL(href); };
  const importNotebook = async (file?: File) => { if (!file) return; try { const imported = parseNotebook(JSON.parse(await file.text())); commit(imported); setSelectedId(imported.cells[0]?.id ?? ""); } catch { window.alert("This file is not a valid Lycium notebook."); } };
  return <section className="notebook-studio" aria-label="Notebook Studio">
    <header className="notebook-studio-toolbar"><strong>Notebook</strong><input aria-label="Notebook title" value={notebook.title} onChange={event => commit({ ...notebook, title: event.target.value.slice(0, 160) })}/><span role="status">{saved ? "Saved" : "Unsaved changes"}</span><button type="button" onClick={save}>Save</button><button type="button" onClick={exportNotebook}><Download size={16}/> Export</button><button type="button" onClick={() => fileRef.current?.click()}><Upload size={16}/> Import</button><input ref={fileRef} hidden type="file" accept=".json,.lynotebook.json,application/json" onChange={event => { void importNotebook(event.target.files?.[0]); event.currentTarget.value = ""; }}/></header>
    <div className="notebook-studio-actions"><button type="button" onClick={() => addCell("code")}><Plus size={15}/> Code</button><button type="button" onClick={() => addCell("markdown")}><Plus size={15}/> Markdown</button><button type="button" disabled={running} onClick={() => void runAll()}><Play size={15}/> Run all</button><button type="button" onClick={() => commit({ ...starter, title: "Untitled notebook", cells: [createCell("code")] })}><FilePlus2 size={15}/> New notebook</button></div>
    <div className="notebook-studio-cells">{notebook.cells.map((cell, index) => <article key={cell.id} className="notebook-studio-cell" data-selected={selectedId === cell.id} onClick={() => setSelectedId(cell.id)}>
      <div className="notebook-cell-gutter">{cell.type === "code" ? <button type="button" aria-label={`Run cell ${index + 1}`} disabled={running} onClick={event => { event.stopPropagation(); void runCell(cell.id); }}><Play size={15}/></button> : <span>{index + 1}</span>}<span>{cell.type === "code" ? "[ ]" : ""}</span></div>
      <div className="notebook-cell-main"><div className="notebook-cell-toolbar"><label><select aria-label={`Cell ${index + 1} type`} value={cell.type} onChange={event => updateCell(cell.id, { type: event.target.value as NotebookCell["type"], output: undefined })}><option value="code">Code</option><option value="markdown">Markdown</option></select></label><button type="button" aria-label="Move cell up" disabled={index === 0} onClick={() => moveCell(cell.id, -1)}><ArrowUp size={15}/></button><button type="button" aria-label="Move cell down" disabled={index === notebook.cells.length - 1} onClick={() => moveCell(cell.id, 1)}><ArrowDown size={15}/></button><button type="button" aria-label="Delete cell" onClick={() => commit({ ...notebook, cells: notebook.cells.filter(item => item.id !== cell.id) })}><Trash2 size={15}/></button></div><textarea spellCheck={false} aria-label={`${cell.type === "code" ? "Code" : "Markdown"} cell ${index + 1}`} value={cell.source} onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && cell.type === "code") { event.preventDefault(); void runCell(cell.id); } }} onChange={event => updateCell(cell.id, { source: event.target.value, output: undefined })}/>{cell.type === "markdown" && <div className="notebook-markdown-preview">{cell.source}</div>}{cell.output !== undefined && <pre className={cell.status === "error" ? "notebook-cell-output is-error" : "notebook-cell-output"}>{cell.output}</pre>}<button className="notebook-insert-below" type="button" onClick={() => addCell(cell.type, index + 1)}>＋ Add cell below</button></div>
    </article>)}</div>
  </section>;
}
