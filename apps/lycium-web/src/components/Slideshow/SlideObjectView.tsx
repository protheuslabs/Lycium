import type { PointerEvent as ReactPointerEvent } from "react";
import type { BlackboardAsset } from "../Blackboard/blackboardModel";
import type { SlideshowObject } from "./slideshowModel";
import MathField from "../Math/MathField";

type Props = { object: SlideshowObject; asset?: BlackboardAsset; selected?: boolean; onPointerDown?: (event: ReactPointerEvent<SVGGElement>) => void; thumbnail?: boolean };

export default function SlideObjectView({ object, asset, selected = false, onPointerDown, thumbnail = false }: Props) {
  const style = object.style, common = { stroke: style.stroke, strokeWidth: style.strokeWidth, opacity: style.opacity, strokeDasharray: style.dash === "dashed" ? "10 7" : undefined, fill: style.fill } as const;
  return <g data-object-id={object.id} transform={`translate(${object.x} ${object.y}) rotate(${object.rotation} ${object.width / 2} ${object.height / 2})`} onPointerDown={onPointerDown} style={{ cursor: thumbnail ? "default" : "move" }}>
    {object.type === "stroke" && <path d={object.points.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`).join(" ")} fill="none" stroke={style.stroke} strokeWidth={style.strokeWidth} opacity={style.opacity} strokeLinecap="round" strokeLinejoin="round"/>}
    {(object.type === "line" || object.type === "arrow") && <line x1={object.points[0].x} y1={object.points[0].y} x2={object.points[1].x} y2={object.points[1].y} {...common} fill="none" markerEnd={object.type === "arrow" ? "url(#slide-arrow)" : undefined}/>}
    {object.type === "rectangle" && <rect width={object.width} height={object.height} rx={object.rounded ? 16 : 0} {...common}/>}
    {object.type === "ellipse" && <ellipse cx={object.width / 2} cy={object.height / 2} rx={object.width / 2} ry={object.height / 2} {...common}/>}
    {object.type === "text" && <g><rect width={object.width} height={object.height} fill="transparent" pointerEvents="all"/><foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-text-render" style={{ color: style.stroke, fontFamily: style.fontFamily === "serif" ? "Georgia, 'Times New Roman', serif" : "Manrope, Arial, sans-serif", fontSize: style.fontSize, fontWeight: style.fontWeight }}>{object.text}</div></foreignObject></g>}
    {object.type === "equation" && <foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="slideshow-equation-render" style={{ color: style.stroke, fontSize: style.fontSize }}><MathField value={object.latex} label="Slide equation" onChange={() => {}} variant="blackboard-equation" readOnly/></div></foreignObject>}
    {(object.type === "image" || object.type === "instrument" || object.type === "slide-instrument") && asset && <image href={asset.dataUrl} width={object.width} height={object.height} preserveAspectRatio="xMidYMid meet"/>}
    {selected && !thumbnail && <rect className="slideshow-selection" width={object.width} height={object.height} pointerEvents="none"/>}
  </g>;
}
