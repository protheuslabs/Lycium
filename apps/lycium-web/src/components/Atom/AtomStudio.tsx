"use client";

import { useEffect, useRef, useState } from "react";
import { Focus, Minus, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import AtomicConstruction from "./AtomicConstruction";
import ElectronConfiguration from "./ElectronConfiguration";
import { ATOM_EXAMPLES, EMPTY_ATOM, parseAtomicDocument, type AtomicDocument } from "./atomicModel";
import { resolveAtomAssistance, type AtomAssistance, type AtomAssistancePreset, type AtomWorkspaceMode } from "./atomConfig";
import { SandboxCommandBar, SandboxCommandGroup, SandboxStatus } from "../Sandbox/SandboxUI";
import SandboxFileActions from "../Sandbox/SandboxFileActions";
import { useDocumentHistory } from "../Sandbox/useDocumentHistory";
import { focusWorkspace, workspaceKeyHandler } from "../Sandbox/useWorkspaceKeyboard";
import { DEFAULT_SANDBOX_VIEWPORT, zoomViewportBy } from "../Sandbox/sandboxViewport";
import { consumeStagedInstrumentDocument, publishInstrumentDocument, registerInstrumentDocumentProvider } from "../Sandbox/instrumentWorkspace";
import "./atomStudio.css";
import "./atomSelection.css";
import "./atomPolish.css";

export type AtomStudioProps = {
  mode?: AtomWorkspaceMode;
  initialDocument?: AtomicDocument;
  transitionDocument?: AtomicDocument;
  transitionSequence?: number;
  transitionInstant?: boolean;
  initialView?: "construction" | "configuration";
  assistance?: AtomAssistancePreset | Partial<AtomAssistance>;
  onChange?: (document: AtomicDocument) => void;
};

export default function AtomStudio({ mode = "standalone", initialDocument, transitionDocument, transitionSequence, transitionInstant = false, initialView = "construction", assistance: assistanceOption, onChange }: AtomStudioProps) {
  const readonly = mode === "readonly";
  const assistance = resolveAtomAssistance(mode, assistanceOption);
  const history = useDocumentHistory(initialDocument??(mode==="standalone"?(consumeStagedInstrumentDocument("atom") as AtomicDocument|null)??EMPTY_ATOM:EMPTY_ATOM), { onChange });
  const historyRef = useRef(history); historyRef.current = history;
  const [view, setView] = useState(initialView);
  const [transitionFrom, setTransitionFrom] = useState<AtomicDocument | null>(null);
  const lastTransition = useRef(transitionSequence);
  const [status, setStatus] = useState("");
  const [viewport,setViewport]=useState(DEFAULT_SANDBOX_VIEWPORT);
  const workspaceRef = useRef<HTMLElement>(null), fileRef = useRef<HTMLInputElement>(null);
  const documentProviderRef = useRef(history.document); documentProviderRef.current = history.document;
  useEffect(() => {
    if (transitionSequence === undefined || transitionSequence === lastTransition.current || !transitionDocument) return;
    let target: AtomicDocument;
    try { target = parseAtomicDocument(transitionDocument); } catch { return; }
    lastTransition.current = transitionSequence;
    const from = historyRef.current.document;
    const animate = !transitionInstant && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTransitionFrom(animate ? from : null);
    historyRef.current.commit(target);
    const timer = animate ? window.setTimeout(() => setTransitionFrom(null), 560) : undefined;
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [transitionDocument, transitionInstant, transitionSequence]);
  useEffect(()=>mode === "standalone" ? registerInstrumentDocumentProvider("atom",()=>documentProviderRef.current) : undefined,[mode]);
  useEffect(()=>{if(mode==="standalone")publishInstrumentDocument("atom",history.document)},[history.document,mode]);
  const clear = () => !readonly && history.commit(EMPTY_ATOM);
  const keyDown = workspaceKeyHandler({ undo: readonly ? undefined : history.undo, redo: readonly ? undefined : history.redo, cancel: () => setStatus("") });
  const exportDocument = () => { const blob = new Blob([JSON.stringify(history.document,null,2)],{type:"application/json"}), url=URL.createObjectURL(blob), anchor=window.document.createElement("a"); anchor.href=url;anchor.download="atom.lycium-atom.json";anchor.click();URL.revokeObjectURL(url); };
  const importDocument = async (file: File) => { try { history.commit(parseAtomicDocument(JSON.parse(await file.text()))); setStatus("Atomic document imported."); } catch { setStatus("That file is not a valid Lycium atomic document."); } };
  return <section ref={workspaceRef} tabIndex={-1} className="atom-studio" data-mode={mode} onKeyDown={keyDown} onPointerDown={() => focusWorkspace(workspaceRef)}>
    <SandboxCommandBar>
      <SandboxCommandGroup><button aria-label="Undo" disabled={readonly || !history.canUndo} onClick={history.undo}><Undo2 size={17}/></button><button aria-label="Redo" disabled={readonly || !history.canRedo} onClick={history.redo}><Redo2 size={17}/></button><button aria-label="Clear atom" disabled={readonly} onClick={clear}><Trash2 size={17}/></button></SandboxCommandGroup>
      <nav className="atom-view-tabs" aria-label="Atom Studio views"><button data-active={view === "construction"} onClick={() => setView("construction")}>Atomic Construction</button><button data-active={view === "configuration"} onClick={() => setView("configuration")}>Electron Configuration</button></nav>
      {assistance.allowExamples && <label className="atom-example-picker">Example <select value="" onChange={event => { if (event.target.value) history.commit(structuredClone(ATOM_EXAMPLES[event.target.value])); }}><option value="">Choose…</option><option value="hydrogen">Hydrogen</option><option value="carbon12">Carbon-12</option><option value="oxygen18">Oxygen-18</option><option value="sodiumIon">Na⁺</option><option value="chloride">Cl⁻</option></select></label>}
      {assistance.allowImportExport && <><input hidden ref={fileRef} type="file" accept="application/json,.json" onChange={event => { const file=event.target.files?.[0];if(file)void importDocument(file);event.target.value="";}}/><SandboxFileActions topbar={mode==="standalone"} importOptions={[{label:"Import atom JSON",onSelect:()=>fileRef.current?.click()}]} exportOptions={history.document.protons+history.document.neutrons+history.document.electrons>0?[{label:"Export atom JSON",onSelect:exportDocument}]:[]}/></>}
      {view === "construction" && <SandboxCommandGroup><button aria-label="Zoom out" onClick={()=>setViewport(current=>zoomViewportBy(current,1/1.18,{width:760,height:520}))}><Minus size={16}/></button><button aria-label="Zoom in" onClick={()=>setViewport(current=>zoomViewportBy(current,1.18,{width:760,height:520}))}><Plus size={16}/></button><button aria-label="Fit atom" title="Fit atom" onClick={()=>setViewport(DEFAULT_SANDBOX_VIEWPORT)}><Focus size={16}/></button></SandboxCommandGroup>}
    </SandboxCommandBar>
    <main className="atom-studio-main">{view === "construction" ? <AtomicConstruction document={history.document} transitionFrom={transitionFrom} assistance={assistance} readonly={readonly} viewport={viewport} onViewportChange={setViewport} onChange={history.commit}/> : <ElectronConfiguration document={history.document} assistance={assistance} readonly={readonly} onChange={history.commit}/>}</main>
    <SandboxStatus>{status}</SandboxStatus>
  </section>;
}
