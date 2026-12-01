import type { PointerEvent as ReactPointerEvent } from "react";
import type { BlackboardAsset, BlackboardObject } from "../Blackboard/blackboardModel";
import BlackboardObjectView from "../Blackboard/BlackboardObjectView";
import CanvasSelectionOverlay from "../Canvas/CanvasSelectionOverlay";
import MathField from "../Math/MathField";
import type { SlideshowObject } from "./slideshowModel";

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
  onTextChange?: (value: string) => void;
  onTextSelection?: (start: number, end: number) => void;
  onEquationChange?: (value: string) => void;
  onStartEditing?: () => void;
  onFinishEditing?: () => void;
};

export default function SlideObjectView({ object, asset, selected = false, primary = false, onPointerDown, onResize, onRotate, thumbnail = false, editing = false, onTextChange, onTextSelection, onEquationChange, onStartEditing, onFinishEditing }: Props) {
  const transform = `translate(${object.x} ${object.y}) rotate(${object.rotation} ${object.width / 2} ${object.height / 2})`;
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
      {editing ? <foreignObject width={object.width} height={object.height}><textarea className="slideshow-inline-editor" autoFocus value={object.text} style={{ color: style.stroke, fontFamily: style.fontFamily === "serif" ? "Georgia, 'Times New Roman', serif" : "Manrope, Arial, sans-serif", fontSize: style.fontSize, fontWeight: style.fontWeight, textAlign: style.textAlign, fontSynthesis: "none" }} onChange={event => onTextChange?.(event.target.value)} onSelect={event => onTextSelection?.(event.currentTarget.selectionStart, event.currentTarget.selectionEnd)} onBlur={onFinishEditing} onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); onFinishEditing?.(); } }} /></foreignObject> : <foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-text-render" style={{ color: style.stroke, fontFamily: style.fontFamily === "serif" ? "Georgia, 'Times New Roman', serif" : "Manrope, Arial, sans-serif", fontSize: style.fontSize, fontWeight: style.fontWeight, textAlign: style.textAlign }}>{object.runs?.length ? object.runs.map((run, index) => <span key={`${index}-${run.text.length}`} style={{ fontWeight: run.bold === undefined ? undefined : run.bold ? 700 : 400, fontStyle: run.italic ? "italic" : undefined, textDecoration: run.underline ? "underline" : undefined }}>{run.text}</span>) : object.text}</div></foreignObject>}
    </g>}
    {object.type === "equation" && (editing ? <foreignObject width={object.width} height={object.height} onPointerDown={event => event.stopPropagation()}><div className="slideshow-equation-edit"><div className="slideshow-equation-render"><MathField value={object.latex} label="Edit slide equation" onChange={value => onEquationChange?.(value)} variant="blackboard-equation" autoFocus/></div><button type="button" onPointerDown={event => event.stopPropagation()} onClick={onFinishEditing}>Done</button></div></foreignObject> : <foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-equation-render" style={{ color: style.stroke, fontSize: style.fontSize }}><MathField value={object.latex} label="Slide equation" onChange={() => {}} variant="blackboard-equation" readOnly/></div></foreignObject>)}
    {object.type === "slide-instrument" && asset && <image href={asset.dataUrl} width={object.width} height={object.height} preserveAspectRatio="xMidYMid meet"/>}
    {selected && !thumbnail && !editing && <CanvasSelectionOverlay width={object.width} height={object.height} locked={object.locked} primary={primary} fullResizeHandles onResize={onResize} onRotate={onRotate}/>}
  </g>;
}
