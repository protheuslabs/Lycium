"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Eraser, Focus, Hand, Minus, MousePointer2, Plus, Redo2, Sparkles, Trash2, Undo2 } from "lucide-react";
import MoleculeCanvas, { type MoleculeEditorTool } from "./MoleculeCanvas";
import { atomBondAvailability, canSetBondOrder, defaultLonePairs, molecularFormula, molarMass, moleculeWarnings } from "./moleculeChemistry";
import { cleanMoleculeLayout, EMPTY_MOLECULE, insertCarbonRing, MOLECULE_EXAMPLES, parseMoleculeDocument, resolveMoleculeAssistance, STARTER_MOLECULE, type MoleculeDocument, type MoleculeWorkspaceConfig } from "./moleculeModel";
import { elements } from "../../chemistry-core";
import { resolveCompound, type CuratedCompound } from "./compoundLibrary";
import ElementPickerDialog from "../PeriodicTable/ElementPickerDialog";
import PeriodicElementTile from "../PeriodicTable/PeriodicElementTile";
import { atomVisual, type MoleculeDisplayMode } from "./moleculeAppearance";
import { useDocumentHistory } from "../Sandbox/useDocumentHistory";
import { focusWorkspace, workspaceKeyHandler } from "../Sandbox/useWorkspaceKeyboard";
import { fitViewport,zoomViewportBy } from "../Sandbox/sandboxViewport";
import { consumeStagedInstrumentDocument, publishInstrumentDocument, registerInstrumentDocumentProvider } from "../Sandbox/instrumentWorkspace";
import SandboxFileActions from "../Sandbox/SandboxFileActions";
import "./moleculeStudio.css";

type Props = MoleculeWorkspaceConfig & { onChange?: (document: MoleculeDocument) => void; transitionDocument?: MoleculeDocument; transitionSequence?: number; transitionInstant?: boolean };
const COMMON_ELEMENTS = ["H", "C", "N", "O", "F", "S", "P", "Cl", "Br"];
const PERIODIC_ELEMENTS = elements.map(item => item.symbol);
const clone = (document: MoleculeDocument): MoleculeDocument => JSON.parse(JSON.stringify(document)) as MoleculeDocument;

export function MoleculeWorkspace({ mode = "standalone", initialDocument, transitionDocument, transitionSequence, transitionInstant = false, allowedElements = PERIODIC_ELEMENTS,
  allowedBondOrders = [1, 2, 3], allowCharges = true, allowLonePairs = true, allowImportExport = mode === "standalone",
  allowTemplates = mode !== "assessment" && mode !== "readonly", showProperties = mode !== "assessment", assistance: assistanceOption, onChange }: Props) {
  const assistance = resolveMoleculeAssistance(mode, assistanceOption);
  const history = useDocumentHistory(clone(initialDocument ?? (mode === "standalone" ? (consumeStagedInstrumentDocument("molecule") as MoleculeDocument|null)??MOLECULE_EXAMPLES.water : EMPTY_MOLECULE)), { onChange });
  const historyRef = useRef(history); historyRef.current = history;
  const lastTransition = useRef(transitionSequence);
  const [tool, setTool] = useState<MoleculeEditorTool>(mode === "readonly" ? "pan" : "select");
  const [element, setElement] = useState(allowedElements.includes("H") ? "H" : allowedElements[0] ?? "H");
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  const [selectedBondId, setSelectedBondId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [displayMode, setDisplayMode] = useState<MoleculeDisplayMode>("model");
  const [showValidationOverlay, setShowValidationOverlay] = useState(false);
  const [showHydrogens, setShowHydrogens] = useState(true);
  const [periodicOpen, setPeriodicOpen] = useState(false);
  const [pickerTargetAtomId, setPickerTargetAtomId] = useState<string | null>(null);
  const [propertiesOpen, setPropertiesOpen] = useState(true);
  const [message, setMessage] = useState("");
  const [compoundInput, setCompoundInput] = useState("");
  const [compoundChoices, setCompoundChoices] = useState<CuratedCompound[]>([]);
  const [transitionFrom, setTransitionFrom] = useState<MoleculeDocument | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const readonly = mode === "readonly";
  const document = history.document;
  useEffect(() => {
    if (transitionSequence === undefined || transitionSequence === lastTransition.current || !transitionDocument) return;
    let target: MoleculeDocument;
    try { target = parseMoleculeDocument(transitionDocument); } catch { return; }
    lastTransition.current = transitionSequence;
    if (!transitionInstant && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setTransitionFrom(historyRef.current.document);
    historyRef.current.commit(clone(target));
    setSelectedAtomId(null); setSelectedBondId(null); setZoom(1); setPan({ x: 0, y: 0 });
  }, [transitionDocument, transitionSequence]);
  const documentProviderRef = useRef(document); documentProviderRef.current = document;
  useEffect(()=>registerInstrumentDocumentProvider("molecule",()=>documentProviderRef.current),[]);
  useEffect(()=>{if(mode==="standalone")publishInstrumentDocument("molecule",document)},[document,mode]);
  const selectedAtom = document.atoms.find(atom => atom.id === selectedAtomId) ?? null;
  const selectedBond = document.bonds.find(bond => bond.id === selectedBondId) ?? null;
  const selectedAtomBonds = selectedAtom ? atomBondAvailability(document, selectedAtom) : null;
  const commit = history.commit, undo = history.undo, redo = history.redo;
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const zoomBy=(factor:number)=>{const next=zoomViewportBy({zoom,panX:pan.x,panY:pan.y},factor,{width:800,height:520});setZoom(next.zoom);setPan({x:next.panX,y:next.panY});};
  const fitView = () => {
    if (!document.atoms.length) { resetView(); return; }
    const xs = document.atoms.map(atom => atom.x), ys = document.atoms.map(atom => atom.y);
    const next = fitViewport({ minX:Math.min(...xs),minY:Math.min(...ys),maxX:Math.max(...xs),maxY:Math.max(...ys) },{width:800,height:520},80,{min:.4,max:2.5});
    setZoom(next.zoom);
    setPan({ x: next.panX, y: next.panY });
  };
  const fitDocument = (target: MoleculeDocument) => {
    if (!target.atoms.length) { resetView(); return; }
    const xs = target.atoms.map(atom => atom.x), ys = target.atoms.map(atom => atom.y);
    const next = fitViewport({ minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }, { width: 800, height: 520 }, 80, { min: .4, max: 2.5 });
    setZoom(next.zoom); setPan({ x: next.panX, y: next.panY });
  };
  const generateCompound = (input = compoundInput) => {
    const result = resolveCompound(input);
    if (result.status === "invalid") { setMessage(result.message); setCompoundChoices([]); return; }
    if (result.status === "unsupported") { setMessage(`No verified structure is available for ${result.formula}. A formula alone cannot determine connectivity.`); setCompoundChoices([]); return; }
    if (result.status === "ambiguous") { setCompoundChoices(result.alternatives); setMessage(`${result.alternatives.length} verified structures share this formula. Choose the intended compound.`); return; }
    applyCompound(result.compound);
  };
  const applyCompound = (item: CuratedCompound) => {
    const target = clone(item.structure);
    commit(target); setSelectedAtomId(null); setSelectedBondId(null); setTool("select"); setCompoundInput(item.name); setCompoundChoices([]); fitDocument(target);
    setMessage(`${item.name} loaded as an editable schematic structure.`);
  };
  const selectElement = (next: string) => { setElement(next); setTool("atom"); setPeriodicOpen(false); };
  const removeSelected = () => {
    if (selectedAtomId) {
      commit({ ...document, atoms: document.atoms.filter(atom => atom.id !== selectedAtomId), bonds: document.bonds.filter(bond => bond.source !== selectedAtomId && bond.target !== selectedAtomId) });
      setSelectedAtomId(null); return;
    }
    if (selectedBondId) { commit({ ...document, bonds: document.bonds.filter(bond => bond.id !== selectedBondId) }); setSelectedBondId(null); }
  };
  const handleWorkspaceKey = workspaceKeyHandler({ undo, redo, remove: !readonly && (selectedAtomId || selectedBondId) ? removeSelected : undefined, cancel: () => { setSelectedAtomId(null); setSelectedBondId(null); } });
  const formula = useMemo(() => molecularFormula(document), [document]);
  const mass = useMemo(() => molarMass(document), [document]);
  const warnings = useMemo(() => moleculeWarnings(document), [document]);
  const inconsistent = warnings.filter(item => item.status === "inconsistent"), unsupported = warnings.filter(item => item.status === "unsupported");
  const exportDocument = () => {
    const blob = new Blob([JSON.stringify(document, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), anchor = window.document.createElement("a");
    anchor.href = url; anchor.download = `${formula === "—" ? "molecule" : formula}.lycium-molecule.json`; anchor.click(); URL.revokeObjectURL(url);
  };
  const importDocument = async (file: File) => {
    try { commit(parseMoleculeDocument(JSON.parse(await file.text()))); setMessage("Molecule imported."); resetView(); }
    catch { setMessage("That file is not a valid Lycium molecule document."); }
  };
  const toolButton = (value: MoleculeEditorTool, label: string, content: React.ReactNode, disabled = false) =>
    <button key={value} type="button" className="molecule-tool-button" data-active={tool === value} aria-pressed={tool === value} aria-label={label} title={label} disabled={disabled || (readonly && value !== "pan")} onClick={() => setTool(value)}>{content}</button>;
  return <section ref={workspaceRef} className="molecule-studio" data-mode={mode} tabIndex={-1} onKeyDown={handleWorkspaceKey} onPointerDown={() => focusWorkspace(workspaceRef)}>
    <div className="molecule-command-bar">
      <div className="molecule-command-group">
        <button type="button" aria-label="Undo" title="Undo" disabled={!history.canUndo || readonly} onClick={undo}><Undo2 size={17} /></button>
        <button type="button" aria-label="Redo" title="Redo" disabled={!history.canRedo || readonly} onClick={redo}><Redo2 size={17} /></button>
        <button type="button" aria-label="Clear molecule" title="Clear molecule" disabled={!document.atoms.length || readonly} onClick={() => { commit(clone(EMPTY_MOLECULE)); setSelectedAtomId(null); setSelectedBondId(null); }}><Trash2 size={17} /></button>
      </div>
      <label className="molecule-display-picker">Display <select value={displayMode} onChange={event => setDisplayMode(event.target.value as MoleculeDisplayMode)}><option value="model">Educational model</option><option value="lewis">Lewis notation</option></select></label>
      <button type="button" className="molecule-hydrogen-toggle" aria-pressed={showHydrogens} onClick={() => setShowHydrogens(value => !value)}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="16" r="3"/><line x1="10" y1="10" x2="14" y2="14"/></svg> Hydrogens</button>
      <button type="button" className="molecule-validation-toggle" aria-pressed={showValidationOverlay} onClick={() => setShowValidationOverlay(value => !value)}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> Validation overlay</button>
      <div className="molecule-command-group">
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1/1.18)}><Minus size={17} /></button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.18)}><Plus size={17} /></button>
        <button type="button" aria-label="Fit molecule to canvas" onClick={fitView}><Focus size={17} /></button>
        {!readonly && <button type="button" aria-label="Clean up molecule layout" title="Clean up molecule layout" disabled={document.atoms.length < 2 || !document.bonds.length} onClick={() => commit(cleanMoleculeLayout(document))}><Sparkles size={17} /></button>}
      </div>
      {allowTemplates && <label className="molecule-example-picker">Example <select value="" onChange={event => { if (event.target.value) { commit(clone(MOLECULE_EXAMPLES[event.target.value])); setSelectedAtomId(null); setSelectedBondId(null); resetView(); } }}>
        <option value="">Choose…</option><option value="water">Water</option><option value="carbonDioxide">Carbon dioxide</option><option value="methane">Methane</option><option value="ammonia">Ammonia</option><option value="ammonium">Ammonium</option><option value="methanol">Methanol</option><option value="ethene">Ethene</option>
      </select></label>}
      {allowTemplates && <form className="molecule-compound-generator" onSubmit={event => { event.preventDefault(); generateCompound(); }}><label htmlFor="molecule-compound-input">Generate verified molecule</label><input id="molecule-compound-input" value={compoundInput} onChange={event => setCompoundInput(event.target.value)} placeholder="Name or formula, e.g. H₂O"/><button type="submit">Generate</button></form>}
      {allowTemplates && allowedElements.includes("C") && allowedBondOrders.includes(1) && <label className="molecule-ring-picker">Insert <select value="" onChange={event => { if (!event.target.value) return; const alternating = event.target.value === "alternating", size = Number(alternating ? 6 : event.target.value) as 3 | 4 | 5 | 6; const result = insertCarbonRing(document, size, alternating); commit(result.document); setSelectedAtomId(result.addedAtomIds[0] ?? null); setSelectedBondId(null); event.target.value = ""; }}><option value="">Ring…</option><option value="3">3-member ring</option><option value="4">4-member ring</option><option value="5">5-member ring</option><option value="6">6-member ring</option>{allowedBondOrders.includes(2) && <option value="alternating">Alternating carbon ring</option>}</select></label>}
      {allowImportExport && <><input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void importDocument(file); event.target.value = ""; }} /><SandboxFileActions topbar={mode==="standalone"} importOptions={[{label:"Import molecule JSON",onSelect:()=>fileRef.current?.click()}]} exportOptions={document.atoms.length?[{label:"Export molecule JSON",onSelect:exportDocument}]:[]}/></>}
    </div>
    {compoundChoices.length > 0 && <div className="molecule-compound-choices" role="group" aria-label="Choose a verified structure">{compoundChoices.map(item => <button type="button" key={item.structureId} onClick={() => applyCompound(item)}>{item.name}<small>{item.formula} · {item.structure.atoms.length} atoms</small></button>)}</div>}
    <div className="molecule-editor-layout">
      <nav className="molecule-editing-rail" aria-label="Molecule editing tools">
        {toolButton("select", "Select and move atoms", <MousePointer2 size={19} />, readonly)}
        {toolButton("pan", "Pan canvas", <Hand size={19} />, false)}
        {toolButton("erase", "Erase atom or bond", <Eraser size={19} />)}
        {allowedBondOrders.map(order => toolButton(`bond-${order}` as MoleculeEditorTool, `${order === 1 ? "Single" : order === 2 ? "Double" : "Triple"} bond`, <span className={`molecule-bond-icon molecule-bond-icon-${order}`} />))}
        {allowLonePairs && toolButton("lone-pair", "Add lone electron pair", <span className="molecule-pair-icon">••</span>)}
        {allowCharges && toolButton("charge-plus", "Increase formal charge", <Plus size={18} />)}
        {allowCharges && toolButton("charge-minus", "Decrease formal charge", <Minus size={18} />)}
        <button type="button" className="molecule-tool-button" aria-label="Delete selected atom or bond" title="Delete selected atom or bond" disabled={(!selectedAtomId && !selectedBondId) || readonly} onClick={removeSelected}><Trash2 size={18} /></button>
      </nav>
      <div className="molecule-canvas-wrap">
        <MoleculeCanvas document={document} tool={tool} element={element} selectedAtomId={selectedAtomId} selectedBondId={selectedBondId} zoom={zoom} pan={pan} displayMode={displayMode} readonly={readonly} showValidationOverlay={showValidationOverlay} showHydrogens={showHydrogens}
          directBondOrder={allowedBondOrders[0] ?? null} assistance={assistance}
          transitionFrom={transitionFrom} onChange={commit} onSelectAtom={setSelectedAtomId} onSelectBond={setSelectedBondId} onPanChange={setPan} onZoomChange={setZoom} onToolChange={setTool} onValidationMessage={setMessage} />
        <span className="molecule-canvas-hint">Place atoms · select a bond tool, then choose two atoms · click lone pairs or charges onto an atom</span>
      </div>
      <aside className="molecule-side-panel">
        <section><h2>Common Elements</h2><div className="molecule-element-palette">{COMMON_ELEMENTS.filter(item => allowedElements.includes(item)).map(symbol => {const commonElement=elements.find(item=>item.symbol===symbol)!;return <PeriodicElementTile type="button" key={symbol} element={commonElement} footer="none" interactive aria-label={symbol} data-selected={tool === "atom" && element === symbol} tileStyle={{"--tile-size":"2.75rem"} as React.CSSProperties} onClick={() => selectElement(symbol)}/>})}</div>
          <button type="button" className="molecule-periodic-toggle" onClick={() => { setPickerTargetAtomId(null); setPeriodicOpen(true); }} aria-expanded={periodicOpen}>Periodic Table</button>
        </section>
        {!readonly && (selectedAtom || selectedBond) && <section className="molecule-selection-editor"><h2>Selected {selectedAtom ? "atom" : "bond"}</h2>
          {selectedAtom ? <><div className="molecule-selected-summary"><span style={{ "--element-color": atomVisual(selectedAtom.element, "model").color } as React.CSSProperties}>{selectedAtom.element}</span><div><strong>{selectedAtom.element}</strong><small>Charge {selectedAtom.formalCharge >= 0 ? "+" : ""}{selectedAtom.formalCharge} · {selectedAtom.lonePairs} lone pair{selectedAtom.lonePairs === 1 ? "" : "s"}{assistance.enforceValenceCapacity && selectedAtomBonds && selectedAtomBonds.total !== null ? ` · ${selectedAtomBonds.available} of ${selectedAtomBonds.total} bond units available` : ""}</small></div></div>
            <div className="molecule-selection-actions"><button type="button" onClick={() => { setPickerTargetAtomId(selectedAtom.id); setPeriodicOpen(true); }}>Element</button>{allowCharges && <><button type="button" aria-label="Decrease selected atom charge" onClick={() => commit({ ...document, atoms: document.atoms.map(atom => atom.id === selectedAtom.id ? { ...atom, formalCharge: atom.formalCharge - 1 } : atom) })}>Charge −</button><button type="button" aria-label="Increase selected atom charge" onClick={() => commit({ ...document, atoms: document.atoms.map(atom => atom.id === selectedAtom.id ? { ...atom, formalCharge: atom.formalCharge + 1 } : atom) })}>Charge +</button></>}{allowLonePairs && <button type="button" onClick={() => commit({ ...document, atoms: document.atoms.map(atom => atom.id === selectedAtom.id ? { ...atom, lonePairs: (atom.lonePairs + 1) % 5 } : atom) })}>Lone pair</button>}</div></>
          : selectedBond && <div className="molecule-selection-actions molecule-bond-order-actions">{allowedBondOrders.map(order => <button type="button" key={order} data-active={selectedBond.order === order} disabled={assistance.enforceValenceCapacity && !canSetBondOrder(document, selectedBond.source, selectedBond.target, order, selectedBond.id)} onClick={() => commit({ ...document, bonds: document.bonds.map(bond => bond.id === selectedBond.id ? { ...bond, order } : bond) })}>{order === 1 ? "Single" : order === 2 ? "Double" : "Triple"}</button>)}</div>}
          <button type="button" className="molecule-selection-delete" onClick={removeSelected}>Delete {selectedAtom ? "atom" : "bond"}</button>
        </section>}
        {showProperties && <section className="molecule-properties"><button type="button" className="molecule-panel-heading" onClick={() => setPropertiesOpen(value => !value)} aria-expanded={propertiesOpen}><span>Properties</span>{propertiesOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
          {propertiesOpen && <div className="molecule-property-content"><dl><div><dt>Formula</dt><dd>{formula}</dd></div><div><dt>Molar mass</dt><dd>{mass ? `${mass.toFixed(3)} g/mol` : "—"}</dd></div><div><dt>Net charge</dt><dd>{document.atoms.reduce((sum, atom) => sum + atom.formalCharge, 0)}</dd></div></dl>
            {assistance.showValenceWarnings && <div className="molecule-validation" data-status={inconsistent.length ? "inconsistent" : unsupported.length ? "unsupported" : "consistent"}>{warnings.length ? <><strong>{inconsistent.length ? `${inconsistent.length} electron-count issue${inconsistent.length === 1 ? "" : "s"}` : "Validation is limited for this structure"}</strong><ul>{warnings.slice(0, 3).map(({ atom, message: warning }) => <li key={atom.id}>{warning}</li>)}</ul></> : <><strong>Structure check</strong><span>{document.atoms.length ? "Electron counts are consistent." : "Add atoms to begin."}</span></>}</div>}
          </div>}
        </section>}
      </aside>
    </div>
    <ElementPickerDialog open={periodicOpen} selectedSymbols={[pickerTargetAtomId ? document.atoms.find(atom => atom.id === pickerTargetAtomId)?.element ?? element : element]} allowedSymbols={allowedElements} onChange={symbols => { const next = symbols[0]; if (!next) return; if (pickerTargetAtomId) { commit({ ...document, atoms: document.atoms.map(atom => atom.id === pickerTargetAtomId ? { ...atom, element: next, lonePairs: assistance.initializeLonePairs ? defaultLonePairs(next) : 0 } : atom) }); setPickerTargetAtomId(null); } else selectElement(next); }} onClose={() => { setPeriodicOpen(false); setPickerTargetAtomId(null); }} />
    <p className="molecule-status" role="status">{message}</p>
  </section>;
}

export default function MoleculeStudio(props:Props) { return <MoleculeWorkspace {...props}/>; }
