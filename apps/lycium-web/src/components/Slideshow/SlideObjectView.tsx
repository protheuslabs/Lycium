import type { PointerEvent as ReactPointerEvent } from "react";
import type { BlackboardAsset, BlackboardObject } from "../Blackboard/blackboardModel";
import BlackboardObjectView from "../Blackboard/BlackboardObjectView";
import CanvasSelectionOverlay from "../Canvas/CanvasSelectionOverlay";
import MathField from "../Math/MathField";
import type { SlideshowObject } from "./slideshowModel";
import type { TextStyleRun } from "../Blackboard/blackboardModel";
import PeriodicTable from "../PeriodicTable/PeriodicTable";
import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import { constrainEmbedPermissions, type EmbedApplicationId, type EmbedPermissions, type HostToEmbedMessage } from "../Embedding/embedProtocol";
import { CodeStudioDemoSlide } from "./CodeStudioDemoSlide";

type Props = {
  object: SlideshowObject;
  asset?: BlackboardAsset;
  selected?: boolean;
  primary?: boolean;
  onPointerDown?: (event: ReactPointerEvent<SVGGElement>) => void;
  onResize?: (event: ReactPointerEvent<SVGCircleElement>) => void;
  onRotate?: (event: ReactPointerEvent<SVGCircleElement>) => void;
  thumbnail?: boolean;
  editing?: boolean;
  onTextChange?: (value: string, runs?: TextStyleRun[]) => void;
  onTextSelection?: (start: number, end: number) => void;
  onEquationChange?: (value: string) => void;
  onStartEditing?: () => void;
  onFinishEditing?: () => void;
  allowEmbeddedInteraction?: boolean;
  passivePresentation?: boolean;
  authorWorkspace?: boolean;
  instantApplicationTransitions?: boolean;
  parentApplicationPermissions?: EmbedPermissions;
  onApplicationState?: (objectId: string, state: unknown) => void;
  onApplicationComplete?: (objectId: string, result: unknown) => void;
  videoSeekTarget?: number;
  videoPlaybackCommand?: Extract<HostToEmbedMessage, { type: "video-playback" }>;
  reactionCommand?: { operation: "play" | "pause" | "reset" | "complete"; token: string };
  onMediaPosition?: (objectId: string, positionSeconds: number, durationSeconds: number | null) => void;
};

export default function SlideObjectView({ object, asset, selected = false, primary = false, onPointerDown, onResize, onRotate, thumbnail = false, editing = false, onTextChange, onTextSelection, onEquationChange, onStartEditing, onFinishEditing, allowEmbeddedInteraction = true, passivePresentation = false, authorWorkspace = false, instantApplicationTransitions = false, parentApplicationPermissions, onApplicationState, onApplicationComplete, videoSeekTarget, videoPlaybackCommand, reactionCommand, onMediaPosition }: Props) {
  const transform = `translate(${object.x} ${object.y}) rotate(${object.rotation} ${object.width / 2} ${object.height / 2})`;
  if (object.type === "slide-application") {
    if (thumbnail) return <g data-object-id={object.id} transform={transform}>
      <rect width={object.width} height={object.height} rx="18" fill="#eff4fa" stroke="#9aaec4" strokeWidth="3"/>
      <text x={object.width / 2} y={object.height / 2 - 10} textAnchor="middle" fill="#18345a" fontSize="30" fontWeight="700">{object.applicationId === "periodic-table" ? "Periodic Table" : object.applicationId === "molecule-studio" ? "Molecule Studio" : object.applicationId === "blackboard" ? "Blackboard" : object.applicationId === "reaction-studio" ? "Reaction Studio" : object.applicationId === "particle-studio" ? "Particle Studio" : object.applicationId === "code-studio-demo" ? "Code Studio Demo" : "Atom Studio"}</text>
      <text x={object.width / 2} y={object.height / 2 + 34} textAnchor="middle" fill="#536174" fontSize="19">{object.applicationId === "code-studio-demo" ? "Versioned code changes" : "Interactive Lycium application"}</text>
    </g>;
    const parentPermissions = parentApplicationPermissions ?? { allowInteraction: allowEmbeddedInteraction, allowAssistance: allowEmbeddedInteraction };
    const permissions = constrainEmbedPermissions(passivePresentation ? { allowInteraction: false, allowAssistance: false } : parentPermissions, { allowInteraction: object.interactionMode === "interactive" && object.permissions.allowInteraction, allowAssistance: object.permissions.allowAssistance });
    if (object.applicationId === "code-studio-demo") return <g data-object-id={object.id} transform={transform} onPointerDown={allowEmbeddedInteraction || passivePresentation ? undefined : onPointerDown} data-passive-presentation={passivePresentation || undefined} style={{ cursor: allowEmbeddedInteraction || passivePresentation ? "default" : "move" }}>
      <foreignObject width={object.width} height={object.height} style={{ overflow: "hidden" }}>
        <CodeStudioDemoSlide artifactId={String(object.config.artifactId)} title={String(object.config.title)} stageCount={Number(object.config.stageCount)} stageIndex={Number(object.config.stageIndex ?? 0)} passivePresentation={passivePresentation} authorWorkspace={authorWorkspace} allowInteraction={permissions.allowInteraction} allowPreviewExecution={allowEmbeddedInteraction && !passivePresentation}/>
      </foreignObject>
      {passivePresentation && <rect width={object.width} height={object.height} fill="transparent" pointerEvents="all" aria-hidden="true" onWheel={event => {
        if (window.parent === window || event.ctrlKey || event.metaKey) return;
        const deltaY = Math.max(-1200, Math.min(1200, event.deltaY));
        if (!deltaY) return;
        event.preventDefault();
        window.parent.postMessage({ protocol: 1, type: "scroll", applicationId: "slideshow", deltaY }, window.location.origin);
      }} />}
      {selected && <CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}
    </g>;
    return <g data-object-id={object.id} transform={transform} onPointerDown={allowEmbeddedInteraction || passivePresentation ? undefined : onPointerDown} data-passive-presentation={passivePresentation || undefined} style={{ cursor: allowEmbeddedInteraction || passivePresentation ? "default" : "move" }}>
      <foreignObject width={object.width} height={object.height} style={{ overflow: "hidden" }}>
        <div className="slideshow-native-application-frame" style={{ width: "100%", height: "100%" }}>
          <NativeApplicationEmbed applicationId={object.applicationId as EmbedApplicationId} config={object.config as never} permissions={permissions} height={object.height} title={`Embedded ${object.applicationId === "periodic-table" ? "Periodic Table" : object.applicationId === "molecule-studio" ? "Molecule Studio" : object.applicationId === "blackboard" ? "Blackboard" : object.applicationId === "reaction-studio" ? "Reaction Studio" : object.applicationId === "particle-studio" ? "Particle Studio" : "Atom Studio"}`} showControls={!passivePresentation} instantTransitions={instantApplicationTransitions} reactionCommand={object.applicationId === "reaction-studio" ? reactionCommand : undefined} className={passivePresentation ? "slideshow-passive-presentation" : allowEmbeddedInteraction ? "" : "slideshow-embed-edit-preview"} onStateChange={state => onApplicationState?.(object.id, state)} onComplete={result => onApplicationComplete?.(object.id, result)} />
        </div>
      </foreignObject>
      {passivePresentation && <rect width={object.width} height={object.height} fill="transparent" pointerEvents="all" aria-hidden="true" onWheel={event => {
        if (window.parent === window || event.ctrlKey || event.metaKey) return;
        const deltaY = Math.max(-1200, Math.min(1200, event.deltaY));
        if (!deltaY) return;
        event.preventDefault();
        window.parent.postMessage({ protocol: 1, type: "scroll", applicationId: "slideshow", deltaY }, window.location.origin);
      }} />}
      {selected && <CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}
    </g>;
  }
  if (object.type === "slide-video") {
    if(thumbnail) return <g data-object-id={object.id} transform={transform}><rect width={object.width} height={object.height} rx="12" fill="#101827"/><text x={object.width/2} y={object.height/2} textAnchor="middle" fill="white" fontSize="24">Video · {object.videoReference.title}</text></g>;
    return <g data-object-id={object.id} transform={transform}><foreignObject width={object.width} height={object.height}><div style={{width:"100%",height:"100%"}}><NativeApplicationEmbed applicationId="video-player" title={object.videoReference.title} config={{videoReference:object.videoReference,controlledPlayback:passivePresentation}} seekTarget={videoSeekTarget} videoPlaybackCommand={videoPlaybackCommand} onMediaPosition={(position,duration)=>onMediaPosition?.(object.id,position,duration)} onComplete={result => onApplicationComplete?.(object.id, result)} permissions={{allowInteraction:false,allowAssistance:false}} height={object.height} showControls={!passivePresentation}/></div></foreignObject>{passivePresentation && <rect width={object.width} height={object.height} fill="transparent" pointerEvents="all" aria-hidden="true" onWheel={event => { if (window.parent === window || event.ctrlKey || event.metaKey) return; const deltaY = Math.max(-1200, Math.min(1200, event.deltaY)); if (!deltaY) return; event.preventDefault(); window.parent.postMessage({ protocol: 1, type: "scroll", applicationId: "slideshow", deltaY }, window.location.origin); }}/ >}{selected&&<CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}</g>;
  }
  if (object.type !== "text" && object.type !== "equation" && object.type !== "slide-instrument") {
    return <g data-object-id={object.id} transform={transform} onPointerDown={onPointerDown} style={{ cursor: thumbnail ? "default" : "move" }}>
      <BlackboardObjectView object={{ ...object, x: 0, y: 0 } as BlackboardObject} asset={asset}/>
      {selected && !thumbnail && <CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}
    </g>;
  }
  const style = object.style;
  return <g data-object-id={object.id} transform={transform} onPointerDown={onPointerDown} onDoubleClick={event => { if (object.type === "text" || object.type === "equation") { event.stopPropagation(); if (!thumbnail) onStartEditing?.(); } }} style={{ cursor: thumbnail ? "default" : "move" }}>
    {object.type === "text" && <g>
      <rect width={object.width} height={object.height} fill="transparent" pointerEvents="all"/>
      {editing ? <foreignObject width={object.width} height={object.height}><div className="slideshow-inline-editor slideshow-text-render" contentEditable suppressContentEditableWarning role="textbox" aria-label="Edit slide text" autoFocus style={{ color: style.stroke, fontFamily: style.fontFamily === "serif" ? "Georgia, 'Times New Roman', serif" : "Manrope, Arial, sans-serif", fontSize: style.fontSize, fontWeight: style.fontWeight, textAlign: style.textAlign, fontSynthesis: "none" }} onInput={event => { const node = event.currentTarget, runs = Array.from(node.childNodes).flatMap(child => { if (child.nodeType === Node.TEXT_NODE) return child.textContent ? [{ text: child.textContent }] : []; if (!(child instanceof HTMLElement)) return []; const marks = child.style; return child.textContent ? [{ text: child.textContent, ...(marks.fontWeight === "700" ? { bold: true } : marks.fontWeight === "400" ? { bold: false } : {}), ...(marks.fontStyle === "italic" ? { italic: true } : {}), ...(marks.textDecoration.includes("underline") ? { underline: true } : {}) }] : []; }); const value = node.innerText.replace(/\n$/, ""); onTextChange?.(value, runs.map(run => run.text).join("") === value && runs.some(run => run.bold !== undefined || run.italic || run.underline) ? runs : undefined); }} onKeyUp={event => { const selection = window.getSelection(), range = selection?.rangeCount ? selection.getRangeAt(0) : null; if (!range || !event.currentTarget.contains(range.startContainer)) return; const prefix = range.cloneRange(); prefix.selectNodeContents(event.currentTarget); prefix.setEnd(range.startContainer, range.startOffset); const start = prefix.toString().length; onTextSelection?.(start, start + range.toString().length); }} onMouseUp={event => { const selection = window.getSelection(), range = selection?.rangeCount ? selection.getRangeAt(0) : null; if (!range || !event.currentTarget.contains(range.startContainer)) return; const prefix = range.cloneRange(); prefix.selectNodeContents(event.currentTarget); prefix.setEnd(range.startContainer, range.startOffset); const start = prefix.toString().length; onTextSelection?.(start, start + range.toString().length); }} onBlur={onFinishEditing} onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); onFinishEditing?.(); } }}><>{object.runs?.length ? object.runs.map((run, index) => <span key={`${index}-${run.text.length}`} style={{ fontWeight: run.bold === undefined ? undefined : run.bold ? 700 : 400, fontStyle: run.italic ? "italic" : undefined, textDecoration: run.underline ? "underline" : undefined }}>{run.text}</span>) : object.text}</></div></foreignObject> : <foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-text-render" style={{ color: style.stroke, fontFamily: style.fontFamily === "serif" ? "Georgia, 'Times New Roman', serif" : "Manrope, Arial, sans-serif", fontSize: style.fontSize, fontWeight: style.fontWeight, textAlign: style.textAlign }}>{object.runs?.length ? object.runs.map((run, index) => <span key={`${index}-${run.text.length}`} style={{ fontWeight: run.bold === undefined ? undefined : run.bold ? 700 : 400, fontStyle: run.italic ? "italic" : undefined, textDecoration: run.underline ? "underline" : undefined }}>{run.text}</span>) : object.text}</div></foreignObject>}
    </g>}
    {object.type === "equation" && (editing ? <foreignObject width={object.width} height={object.height} onPointerDown={event => event.stopPropagation()}><div className="slideshow-equation-edit"><div className="slideshow-equation-render"><MathField value={object.latex} label="Edit slide equation" onChange={value => onEquationChange?.(value)} variant="blackboard-equation" autoFocus/></div><button type="button" onPointerDown={event => event.stopPropagation()} onClick={onFinishEditing}>Done</button></div></foreignObject> : <foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-equation-render" style={{ color: style.stroke, fontSize: style.fontSize }}><MathField value={object.latex} label="Slide equation" onChange={() => {}} variant="blackboard-equation" readOnly/></div></foreignObject>)}
    {object.type === "slide-instrument" && object.sourceTool === "periodic-table" && <foreignObject width={object.width} height={object.height} style={{ overflow: "hidden", pointerEvents: "none" }}><div style={{ width: "117.65%", height: "117.65%", transform: "scale(.85)", transformOrigin: "top left", overflow: "hidden" }}><PeriodicTable mode="presentation" readOnly initialTab="properties" defaultSelectedSymbols={Array.isArray((object.sourceDocument as { selectedSymbols?: unknown })?.selectedSymbols) ? (object.sourceDocument as { selectedSymbols: string[] }).selectedSymbols : ["O"]} /></div></foreignObject>}
    {object.type === "slide-instrument" && object.sourceTool !== "periodic-table" && asset && <image href={asset.dataUrl} width={object.width} height={object.height} preserveAspectRatio="xMidYMid meet"/>}
    {selected && !thumbnail && !editing && <CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}
  </g>;
}
