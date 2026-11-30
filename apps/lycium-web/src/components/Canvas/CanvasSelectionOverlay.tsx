import type { PointerEvent as ReactPointerEvent } from "react";
import "./canvasSelection.css";

export default function CanvasSelectionOverlay({width,height,locked=false,primary=false,onResize,onRotate}:{width:number;height:number;locked?:boolean;primary?:boolean;onResize?:(event:ReactPointerEvent<SVGCircleElement>)=>void;onRotate?:(event:ReactPointerEvent<SVGCircleElement>)=>void}){
  return <g className="canvas-selection-overlay" data-locked={locked}>
    <rect className="canvas-selection-bounds" x={-5} y={-5} width={width+10} height={height+10}/>
    {primary&&!locked&&<><circle className="canvas-transform-handle canvas-resize-handle" cx={width+5} cy={height+5} r={6} onPointerDown={onResize}/><line className="canvas-rotation-stem" x1={width/2} y1={-5} x2={width/2} y2={-27}/><circle className="canvas-transform-handle canvas-rotate-handle" cx={width/2} cy={-32} r={6} onPointerDown={onRotate}/></>}
  </g>;
}
