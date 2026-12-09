import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import MoleculeDiagram from "../Molecule/MoleculeDiagram";
import { verifiedCompound } from "../Molecule/compoundLibrary";
import { aggregateParticleSpecies, createReactionPlaybackPlan, scaleOutcomeToExtent, type ReactionDocument, type ReactionSpecies } from "./reactionModel";
import { DisplayEquation, SpeciesNotation } from "./ReactionEquation";
import "./reactionMappedAnimation.css";
import "./reactionResponsive.css";

type Props = { document: ReactionDocument; readonly: boolean; showResults: boolean; onChange: (next: ReactionDocument) => void; playbackCommand?: { operation: "play" | "pause" | "reset" | "complete"; token: string }; onPlaybackComplete?: (token: string) => void };

function ParticleGlyph({ species, index }: { species: ReactionSpecies; index: number }) {
  const compound = verifiedCompound(species);
  return <div className="reaction-particle" data-representation={compound ? "molecule" : "formula"} style={{ "--particle-delay": `${index * 45}ms` } as CSSProperties} title={compound?.name ?? species.formula}>{compound ? <MoleculeDiagram document={compound.structure} label={`${compound.name} molecule`}/> : <span className="reaction-formula-particle"><SpeciesNotation species={species} showCoefficient={false}/><small>{species.phase === "solid" ? "solid formula unit" : species.phase === "aqueous" ? "aqueous species" : "formula unit"}</small></span>}</div>;
}

function Inventory({ label, species, quantities }: { label: string; species: ReactionSpecies[]; quantities: Record<string, number> }) {
  return <section className="reaction-inventory"><h3>{label}</h3><div className="reaction-inventory-species">{species.map(entry => { const quantity = Math.max(0, Math.floor(quantities[entry.id] ?? 0)); const shown = Math.min(quantity, 12); return <div className="reaction-inventory-group" key={entry.id}><div className="reaction-particle-label"><SpeciesNotation species={entry} showCoefficient={false}/><b>× {quantity}</b></div><div className="reaction-particle-cloud">{Array.from({ length: shown }, (_, index) => <ParticleGlyph key={index} species={entry} index={index}/>)}{quantity > shown && <span className="reaction-overflow">+{quantity - shown}</span>}</div></div>; })}</div></section>;
}

function MappedWaterAnimation({ pairs, phase, playing }: { pairs: NonNullable<ReturnType<typeof createReactionPlaybackPlan>["atomPairs"]>; phase: string; playing: boolean }) {
  const mappedPairs = pairs.slice(0, 6);
  const point = (id: string, destination: boolean) => {
    const [encodedSpecies, copyText, atomId] = id.split(":");
    let species = encodedSpecies;
    try { species = decodeURIComponent(encodedSpecies ?? ""); } catch { species = encodedSpecies; }
    const copy = Number(copyText) || 0, atom = atomId?.slice(-1) === "2" ? 1 : 0;
    if (!destination) return species === "h2" ? { x: 28 + atom * 22, y: 26 + copy * 32 } : { x: 28 + atom * 22, y: 112 };
    return species === "h2o" ? atomId === "o" ? { x: 230, y: 48 + (copy % 2) * 58 } : { x: atom === 0 ? 205 : 255, y: 48 + (copy % 2) * 58 } : { x: 230, y: 48 };
  };
  const start = mappedPairs.map(pair => point(pair.from, false)), end = mappedPairs.map(pair => point(pair.to, true));
  const css = (index: number): CSSProperties => {
    const a = start[index]!, b = end[index]!;
    return { "--atom-start": `translate(${a.x}px, ${a.y}px)`, "--atom-mid": `translate(${(a.x + b.x) / 2}px, ${(a.y + b.y) / 2}px)`, "--atom-end": `translate(${b.x}px, ${b.y}px)`, animationPlayState: playing ? "running" : "paused" } as CSSProperties;
  };
  return <section className="reaction-mapped-water" data-phase={phase} aria-label="Curated water formation atom map"><h3>One balanced reaction unit · curated atom map</h3><svg viewBox="0 0 300 150" role="img" aria-label="Hydrogen and oxygen atoms are mapped into two water molecules">
    <g className="reaction-map-source-bonds"><line x1="28" y1="26" x2="50" y2="26"/><line x1="28" y1="58" x2="50" y2="58"/><line x1="28" y1="112" x2="50" y2="112"/></g>
    <g className="reaction-map-product-bonds"><line x1="230" y1="48" x2="205" y2="48"/><line x1="230" y1="48" x2="255" y2="48"/><line x1="230" y1="106" x2="205" y2="106"/><line x1="230" y1="106" x2="255" y2="106"/></g>
    {mappedPairs.map((pair, index) => <g key={pair.from} className={`reaction-map-atom atom-${pair.element}`} style={css(index)}><circle r="10"/><text textAnchor="middle" dominantBaseline="central">{pair.element}</text></g>)}
    <text className="reaction-map-start-label" x="10" y="140">reactant atoms</text><text className="reaction-map-end-label" x="210" y="140">product atoms</text>
  </svg><p>Atoms are conserved; this schematic does not describe a mechanism or intermediate.</p></section>;
}

export default function ParticleView({ document, readonly, showResults, onChange, playbackCommand, onPlaybackComplete }: Props) {
  const [hasReacted, setHasReacted] = useState(false);
  const [extentFraction, setExtentFraction] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<"ready"|"prepare"|"gather"|"transform"|"complete">("ready");
  const [rate, setRate] = useState(1);
  const reactionSignature = JSON.stringify([document.reactants.map(item => [item.formula, item.coefficient]), document.products.map(item => [item.formula, item.coefficient])]);
  const handledCommand = useRef("");
  useEffect(() => { setHasReacted(false); setPlaying(false); setPhase("ready"); }, [reactionSignature]);
  useEffect(() => { if (!playing) return; const phases:[typeof phase,number][]=[["prepare",250],["gather",500],["transform",700],["complete",650]]; let timer=0; let index=phase==="ready"?0:phase==="prepare"?1:phase==="gather"?2:phase==="transform"?3:4; const finish=()=>{setPlaying(false);setHasReacted(true);if(playbackCommand?.operation==="play")onPlaybackComplete?.(playbackCommand.token);}; const run=()=>{ if(index>=phases.length){finish();return;} const [next,duration]=phases[index++]!; setPhase(next); if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){ setPhase("complete"); finish(); return; } timer=window.setTimeout(run,duration/rate); }; run(); return()=>window.clearTimeout(timer); },[playing,rate]);
  const playbackPlanBase = createReactionPlaybackPlan(document);
  const outcome = playbackPlanBase.valid ? scaleOutcomeToExtent(document, playbackPlanBase, extentFraction) : playbackPlanBase;
  const playbackPlan = outcome;
  const setExtentFractionSafe = (fraction: number) => { setExtentFraction(Math.max(0, Math.min(1, fraction))); setHasReacted(false); };
  const reactantGroups = aggregateParticleSpecies(document.reactants, document.particleQuantities), productGroups = aggregateParticleSpecies(document.products);
  const reactants = reactantGroups.map(group => group.species), products = productGroups.map(group => group.species);
  const initial = Object.fromEntries(reactantGroups.map(group => [group.species.id, group.quantity]));
  const updateQuantity = (memberIds: string[], amount: number) => { const [primary, ...duplicates] = memberIds; setHasReacted(false); onChange({ ...document, particleQuantities: { ...document.particleQuantities, [primary]: Math.max(0, Math.min(999, Math.floor(amount) || 0)), ...Object.fromEntries(duplicates.map(id => [id, 0])) } }); };
  const reset = () => { setPlaying(false); setPhase("ready"); setHasReacted(false); };
  const play = () => { if (!playbackPlan.valid) return; setHasReacted(false); setPhase("ready"); setPlaying(true); };
  useEffect(() => { if (!playbackCommand || handledCommand.current === playbackCommand.token) return; handledCommand.current = playbackCommand.token; if (playbackCommand.operation === "play") play(); else if (playbackCommand.operation === "pause") setPlaying(false); else if (playbackCommand.operation === "reset") reset(); else { setPlaying(false); setHasReacted(true); setPhase("complete"); onPlaybackComplete?.(playbackCommand.token); } }, [playbackCommand, playbackPlan.valid, onPlaybackComplete]);
  const canRevealOutcome = Boolean(outcome?.valid) || !showResults;
  const extentControl = !readonly && playbackPlan.valid && extentFraction > 0;
  const shownPhase = playbackCommand?.operation === "complete" ? "complete" : phase;
  const shownReacted = hasReacted || playbackCommand?.operation === "complete" || extentFraction < 1;
  return <div className="reaction-particle-view"><div className="reaction-particle-header"><div><span>Particle view</span><h2>See ratios, products, and leftovers</h2></div><DisplayEquation document={document}/></div>
    <div className="reaction-particle-canvas" aria-label={`Reaction playback: ${shownPhase === "ready" ? "ready" : shownPhase}`}>
      <div data-reaction-phase={shownPhase} className={`reaction-transition-side ${playing && shownPhase==="gather" ? "is-gathering" : ""}`}><Inventory label={shownReacted && showResults && outcome?.valid ? "Reactants remaining" : "Initial reactants"} species={reactants} quantities={shownReacted && showResults && outcome?.valid ? outcome.remaining : initial}/></div><div className="reaction-process-arrow" data-phase={shownPhase}><span>{shownPhase==="transform"?"⇢":"→"}</span><small>{shownPhase==="ready"?"ready to react":shownPhase==="complete"?`${outcome?.batches ?? 0} complete batches`:shownPhase}</small></div><div data-reaction-phase={shownPhase} className={`reaction-transition-side ${playing && shownPhase==="complete" ? "is-arriving" : ""}`}><Inventory label="Products formed" species={products} quantities={shownReacted && showResults && outcome?.valid ? outcome.products : {}}/></div>
    </div>
    {playbackPlan.representation === "mapped-water" && shownPhase !== "ready" && <MappedWaterAnimation pairs={playbackPlan.atomPairs ?? []} phase={shownPhase} playing={playing}/>}
    {extentControl && <label className="reaction-extent-control"><span>Reaction extent</span><input type="range" min="0" max="1" step="0.05" value={extentFraction} aria-label={`Reaction extent fraction: ${(extentFraction*100).toFixed(0)}%`} onChange={event => setExtentFractionSafe(Number(event.target.value))}/><output>{`${(extentFraction*100).toFixed(0)}%`}</output></label>}
    <div className="reaction-particle-controls"><div className="reaction-quantity-controls">{reactantGroups.map(group => <label key={group.species.id}><SpeciesNotation species={group.species} showCoefficient={false}/><span>Initial particles</span><input type="number" min="0" max="999" value={group.quantity} readOnly={readonly} onChange={event => updateQuantity(group.memberIds, Number(event.target.value))}/></label>)}</div><div className="reaction-particle-actions">{(shownReacted || shownPhase!=="ready") && <button className="reaction-secondary-action" onClick={reset}><RotateCcw size={16}/> Reset animation</button>}<label>Playback speed<select aria-label="Reaction playback speed" value={rate} onChange={event=>setRate(Number(event.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select></label><button className="reaction-primary-action" disabled={!canRevealOutcome || (!playing && (!outcome?.valid || !playbackPlan.valid))} onClick={() => playing ? setPlaying(false) : phase!=="ready" && !hasReacted ? setPlaying(true) : play()}>{playing?<><Pause size={16}/> Pause</>:<><Play size={16}/> {shownPhase!=="ready"&&!shownReacted?"Resume":shownReacted?"Replay reaction":"Play reaction"}</>}</button></div></div>
    {!playbackPlan.valid && <p className="reaction-model-note" role="status">{playbackPlan.reason}</p>}
    {showResults && shownReacted && <div className="reaction-particle-result">{outcome?.valid ? <><Sparkles size={18}/><span><b>{outcome.batches}</b> complete reaction batches. {outcome.representation !== "mapped-water" ? "See the conservation table for exact limiting reactants." : "Reactants are in exact stoichiometric proportion."}</span></> : <span>Balance the equation to run the particle model.</span>}</div>}
    {playing && <p className="reaction-model-note" role="status" aria-live="polite">{playbackPlan.representation === "mapped-water" ? "Water formation schematic: atoms are conserved; no reaction mechanism is implied." : "Schematic group transition; atom pathways are not mapped for this reaction."}</p>}
    <p className="reaction-model-note">Simplified inventory model: particles represent stoichiometric amounts, not a reaction mechanism or molecular dynamics simulation.</p>
  </div>;
}
