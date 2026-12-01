import type { PointerEvent as ReactPointerEvent } from "react";
import "./canvasSelection.css";

export default function CanvasSelectionOverlay({width,height,locked=false,primary=false,fullResizeHandles=false,onResize,onRotate}:{width:number;height:number;locked?:boolean;primary?:boolean;fullResizeHandles?:boolean;onResize?:(event:ReactPointerEvent<SVGCircleElement>)=>void;onRotate?:(event:ReactPointerEvent<SVGCircleElement>)=>void}){
  const handles = fullResizeHandles ? [[0,0,"nw"],[width/2,0,"n"],[width,0,"ne"],[width,height/2,"e"],[width,height,"se"],[width/2,height,"s"],[0,height,"sw"],[0,height/2,"w"]] as const : [[width,height,"se"]] as const;
  return <g className="canvas-selection-overlay" data-locked={locked}>
    <rect className="canvas-selection-bounds" x={-5} y={-5} width={width+10} height={height+10}/>
    {primary&&!locked&&<>{handles.map(([x,y,position])=><circle key={position} data-resize-handle={position} className="canvas-transform-handle canvas-resize-handle" cx={x} cy={y} r={5} onPointerDown={onResize}/>)}<line className="canvas-rotation-stem" x1={width/2} y1={-5} x2={width/2} y2={-27}/><circle className="canvas-transform-handle canvas-rotate-handle" cx={width/2} cy={-32} r={6} onPointerDown={onRotate}/></>}
  </g>;
}
