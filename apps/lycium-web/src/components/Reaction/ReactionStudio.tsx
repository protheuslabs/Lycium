"use client";

import { useRef, useState } from "react";
import { Download, Redo2, RotateCcw, Trash2, Undo2, Upload } from "lucide-react";
import { SandboxCommandBar, SandboxCommandGroup, SandboxStatus } from "../Sandbox/SandboxUI";
import { useDocumentHistory } from "../Sandbox/useDocumentHistory";
import { focusWorkspace, workspaceKeyHandler } from "../Sandbox/useWorkspaceKeyboard";
import EquationBuilder from "./EquationBuilder";
import ParticleView from "./ParticleView";
import StoichiometryView from "./StoichiometryView";
import { EMPTY_REACTION, parseReactionDocument, parseReactionText, REACTION_EXAMPLES, type ReactionDocument, type ReactionView } from "./reactionModel";
import "./reactionStudio.css";

export type ReactionWorkspaceMode = "standalone" | "embedded" | "readonly" | "assessment";
export type ReactionAssistance = { automaticBalance: boolean; balanceIndicators: boolean; elementCounts: boolean; particleResults: boolean; calculations: boolean; examples: boolean; importExport: boolean; formulaEditing: boolean; coefficientEditing: boolean };
export type ReactionStudioProps = { mode?: ReactionWorkspaceMode; initialDocument?: ReactionDocument; initialView?: ReactionView; assistance?: Partial<ReactionAssistance>; onChange?: (document: ReactionDocument) => void };

const PRESETS: Record<ReactionWorkspaceMode, ReactionAssistance> = {
  standalone: { automaticBalance: true, balanceIndicators: true, elementCounts: true, particleResults: true, calculations: true, examples: true, importExport: true, formulaEditing: true, coefficientEditing: true },
  embedded: { automaticBalance: true, balanceIndicators: true, elementCounts: true, particleResults: true, calculations: true, examples: false, importExport: false, formulaEditing: true, coefficientEditing: true },
  readonly: { automaticBalance: false, balanceIndicators: true, elementCounts: true, particleResults: true, calculations: true, examples: false, importExport: false, formulaEditing: false, coefficientEditing: false },
  assessment: { automaticBalance: false, balanceIndicators: false, elementCounts: false, particleResults: false, calculations: false, examples: false, importExport: false, formulaEditing: true, coefficientEditing: true },
};

export default function ReactionStudio({ mode = "standalone", initialDocument = REACTION_EXAMPLES.water.document, initialView = "equation", assistance: assistanceOverrides, onChange }: ReactionStudioProps) {
  const readonly = mode === "readonly";
  const assistance = { ...PRESETS[mode], ...assistanceOverrides };
  const history = useDocumentHistory(structuredClone(initialDocument), { onChange });
  const [view, setView] = useState<ReactionView>(initialView), [status, setStatus] = useState(""), [pasteValue, setPasteValue] = useState("");
  const workspaceRef = useRef<HTMLElement>(null), fileRef = useRef<HTMLInputElement>(null);
  const keyDown = workspaceKeyHandler({ undo: readonly ? undefined : history.undo, redo: readonly ? undefined : history.redo, cancel: () => setStatus("") });
  const loadText = () => { try { history.commit(parseReactionText(pasteValue)); setPasteValue(""); setStatus("Equation loaded."); } catch (error) { setStatus(error instanceof Error ? error.message : "Could not parse that equation."); } };
  const importDocument = async (file: File) => { try { history.commit(parseReactionDocument(JSON.parse(await file.text()))); setStatus("Reaction document imported."); } catch { setStatus("That file is not a valid Lycium reaction document."); } };
  const exportDocument = () => { const blob = new Blob([JSON.stringify(history.document, null, 2)], { type: "application/json" }), url = URL.createObjectURL(blob), anchor = window.document.createElement("a"); anchor.href = url; anchor.download = "reaction.lycium-reaction.json"; anchor.click(); URL.revokeObjectURL(url); };
  return <section ref={workspaceRef} tabIndex={-1} className="reaction-studio" data-mode={mode} onKeyDown={keyDown} onPointerDown={() => focusWorkspace(workspaceRef)}>
    <SandboxCommandBar>
      <SandboxCommandGroup><button aria-label="Undo" disabled={readonly || !history.canUndo} onClick={history.undo}><Undo2 size={17}/></button><button aria-label="Redo" disabled={readonly || !history.canRedo} onClick={history.redo}><Redo2 size={17}/></button><button aria-label="Clear reaction" disabled={readonly} onClick={() => history.commit(EMPTY_REACTION)}><Trash2 size={17}/></button><button aria-label="Reset example" disabled={readonly} onClick={() => history.commit(structuredClone(initialDocument))}><RotateCcw size={17}/></button></SandboxCommandGroup>
      <nav className="reaction-view-tabs" aria-label="Reaction Studio views"><button data-active={view === "equation"} onClick={() => setView("equation")}>Equation Builder</button><button data-active={view === "particles"} onClick={() => setView("particles")}>Particle View</button><button data-active={view === "stoichiometry"} onClick={() => setView("stoichiometry")}>Stoichiometry</button></nav>
      {assistance.examples && <label className="reaction-example-picker">Example<select value="" onChange={event => { const example = REACTION_EXAMPLES[event.target.value]; if (example) history.commit(structuredClone(example.document)); }}><option value="">Choose…</option>{Object.entries(REACTION_EXAMPLES).map(([id, example]) => <option key={id} value={id}>{example.name}</option>)}</select></label>}
      {assistance.importExport && <div className="reaction-file-actions"><input hidden ref={fileRef} type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; if (file) void importDocument(file); event.target.value = ""; }}/><button onClick={() => fileRef.current?.click()}><Upload size={15}/>Import</button><button onClick={exportDocument}><Download size={15}/>Export</button></div>}
    </SandboxCommandBar>
    {view === "equation" && !readonly && assistance.formulaEditing && <div className="reaction-paste-row"><label>Paste equation<input value={pasteValue} onChange={event => setPasteValue(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.stopPropagation(); loadText(); } }} placeholder="C3H8 + O2 → CO2 + H2O"/></label><button disabled={!pasteValue.trim()} onClick={loadText}>Load</button></div>}
    <main className="reaction-studio-main">{view === "equation" ? <EquationBuilder document={history.document} readonly={readonly} allowAutomaticBalance={assistance.automaticBalance} showBalanceIndicator={assistance.balanceIndicators} showCounts={assistance.elementCounts} allowFormulaEditing={assistance.formulaEditing} allowCoefficientEditing={assistance.coefficientEditing} onChange={history.commit} onStatus={setStatus}/> : view === "particles" ? <ParticleView document={history.document} readonly={readonly} showResults={assistance.particleResults} onChange={history.commit}/> : <StoichiometryView document={history.document} readonly={readonly} showCalculations={assistance.calculations} onChange={history.commit}/>}</main>
    <SandboxStatus>{status}</SandboxStatus>
  </section>;
}
