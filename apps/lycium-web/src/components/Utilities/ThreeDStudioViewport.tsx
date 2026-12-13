"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Box, Camera, ChevronDown, Maximize, Move3D, Rotate3D, ZoomIn } from "lucide-react";
import {
  type EditSelectionMode, type RuntimeCameraView, type RuntimeTransform, type ShadingMode, type ThreeDStudioRuntime, type TransformMode,
  type ViewDirection,
} from "./threeDStudioRuntime";
import type { ThreeDStudioDocument } from "./threeDStudioModel";

type Props = {
  document: ThreeDStudioDocument;
  selectedIds: string[];
  transformMode: TransformMode;
  editMode: EditSelectionMode | null;
  selectedElements: number[];
  shading: ShadingMode;
  onSelect: (objectId: string, elementIndex?: number, additive?: boolean) => void;
  onTransformStart: () => void;
  onTransformRejected: (message:string) => void;
  onTransformsCommit: (transforms: RuntimeTransform[]) => void;
  onCameraCommit: (camera: RuntimeCameraView) => void;
  onRuntimeReady: (runtime: ThreeDStudioRuntime | null) => void;
};

const VIEW_OPTIONS: { direction: ViewDirection; label: string }[] = [
  { direction:"front",label:"Front" },{ direction:"back",label:"Back" },{ direction:"top",label:"Top" },
  { direction:"bottom",label:"Bottom" },{ direction:"left",label:"Left" },{ direction:"right",label:"Right" },
];

export function ThreeDStudioViewport({ document, selectedIds, transformMode, editMode, selectedElements, shading, onSelect, onTransformStart, onTransformRejected, onTransformsCommit, onCameraCommit, onRuntimeReady }:Props) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const runtimeRef=useRef<ThreeDStudioRuntime|null>(null);
  const callbacksRef=useRef({onTransformStart,onTransformRejected,onTransformsCommit,onCameraCommit,onRuntimeReady});
  const [webglError,setWebglError]=useState("");
  const [runtimeReady,setRuntimeReady]=useState(false);
  const [viewMenu,setViewMenu]=useState(false);
  const pointerRef=useRef<{x:number;y:number;id:number}|null>(null);
  callbacksRef.current={onTransformStart,onTransformRejected,onTransformsCommit,onCameraCommit,onRuntimeReady};

  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    let alive=true;
    void import("./threeDStudioRuntime").then(({ThreeDStudioRuntime})=>{
      if(!alive)return;
      try{
        const runtime=new ThreeDStudioRuntime(canvas,document,{onTransformStart:()=>callbacksRef.current.onTransformStart(),onTransformRejected:message=>callbacksRef.current.onTransformRejected(message),onTransformCommit:values=>callbacksRef.current.onTransformsCommit(values),onCameraCommit:camera=>callbacksRef.current.onCameraCommit(camera)});
        runtimeRef.current=runtime;callbacksRef.current.onRuntimeReady(runtime);setWebglError("");setRuntimeReady(true);
      }catch(error){setWebglError(error instanceof Error?error.message:"WebGL could not be initialized in this browser.");}
    }).catch(error=>setWebglError(error instanceof Error?error.message:"3D runtime failed to load."));
    return()=>{alive=false;runtimeRef.current?.dispose();runtimeRef.current=null;callbacksRef.current.onRuntimeReady(null);};
  },[]);

  useEffect(()=>{runtimeRef.current?.setDocument(document);runtimeRef.current?.setShading(shading);},[document,shading]);
  useEffect(()=>{runtimeRef.current?.setSelection(selectedIds);},[selectedIds]);
  useEffect(()=>{runtimeRef.current?.setTransformMode(transformMode);},[transformMode,selectedIds]);
  useEffect(()=>{
    const runtime=runtimeRef.current;if(!runtime)return;
    runtime.setEditMode(editMode);
    if(editMode)runtime.setEditSelection(editMode,selectedElements);
  },[document,editMode,selectedIds,selectedElements]);

  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const observer=new ResizeObserver(()=>runtimeRef.current?.resize());observer.observe(canvas.parentElement!);
    return()=>observer.disconnect();
  },[]);

  const pointerDown=(event:PointerEvent<HTMLCanvasElement>)=>{pointerRef.current={x:event.clientX,y:event.clientY,id:event.pointerId};};
  const pointerUp=(event:PointerEvent<HTMLCanvasElement>)=>{
    const start=pointerRef.current;pointerRef.current=null;
    if(!start||start.id!==event.pointerId||Math.hypot(event.clientX-start.x,event.clientY-start.y)>4)return;
    const runtime=runtimeRef.current;if(!runtime)return;
    const hit=runtime.pick(event.clientX,event.clientY,event.currentTarget.getBoundingClientRect(),editMode);
    if(hit)onSelect(hit.objectId,hit.elementIndex,event.ctrlKey||event.metaKey||event.shiftKey);else if(!editMode)onSelect("",undefined,event.ctrlKey||event.metaKey||event.shiftKey);
  };
  const fullscreen=()=>{const element=canvasRef.current?.parentElement;if(!element)return;if(globalThis.document.fullscreenElement)void globalThis.document.exitFullscreen();else void element.requestFullscreen();};

  return <div className="lycium-3d-viewport" data-testid="three-d-viewport">
    <canvas ref={canvasRef} className="lycium-3d-canvas" aria-label="Interactive 3D scene viewport" onPointerDown={pointerDown} onPointerUp={pointerUp} onContextMenu={event=>event.preventDefault()} />
    {webglError&&<div className="lycium-3d-webgl-error" role="alert"><strong>3D rendering is unavailable.</strong><span>{webglError}</span><span>Try an updated browser with WebGL enabled. Your local project remains saved.</span></div>}
    {!runtimeReady&&!webglError&&<div className="lycium-3d-loading" role="status">Preparing the 3D viewport…</div>}
    {runtimeReady&&!webglError&&<>
      <div className="lycium-3d-viewport-tools" aria-label="Viewport controls">
        <button type="button" onClick={()=>runtimeRef.current?.frame([])} title="Frame all objects" aria-label="Frame all objects"><Box size={15}/></button>
        <button type="button" onClick={()=>runtimeRef.current?.frame()} title="Frame selection" aria-label="Frame selection"><ZoomIn size={15}/></button>
        <div className="lycium-3d-view-menu">
          <button type="button" onClick={()=>setViewMenu(open=>!open)} aria-expanded={viewMenu} aria-label="Choose viewport direction" title="Choose viewport direction"><Camera size={15}/><ChevronDown size={12}/></button>
          {viewMenu&&<div className="lycium-3d-view-popover">{VIEW_OPTIONS.map(option=><button type="button" key={option.direction} onClick={()=>{runtimeRef.current?.setView(option.direction);setViewMenu(false);}}>{option.label}</button>)}<button type="button" onClick={()=>{runtimeRef.current?.setView("camera");setViewMenu(false);}}>Saved camera</button></div>}
        </div>
        <button type="button" onClick={fullscreen} title="Toggle viewport fullscreen" aria-label="Toggle viewport fullscreen"><Maximize size={15}/></button>
      </div>
      <svg className="lycium-3d-axis-gizmo" viewBox="0 0 100 100" role="group" aria-label="Viewport orientation cube">
        <g role="button" tabIndex={0} aria-label="Top view" onClick={()=>runtimeRef.current?.setView("top")} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setView("top");}}><polygon points="50,8 90,30 50,53 10,30" className="lycium-3d-cube-top"/><text x="50" y="31">TOP</text></g>
        <g role="button" tabIndex={0} aria-label="Front view" onClick={()=>runtimeRef.current?.setView("front")} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setView("front");}}><polygon points="10,30 50,53 50,94 10,71" className="lycium-3d-cube-front"/><text x="30" y="65">FRONT</text></g>
        <g role="button" tabIndex={0} aria-label="Right view" onClick={()=>runtimeRef.current?.setView("right")} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setView("right");}}><polygon points="50,53 90,30 90,71 50,94" className="lycium-3d-cube-right"/><text x="70" y="65">RIGHT</text></g>
        <g role="button" tabIndex={0} aria-label="Top-front edge view" onClick={()=>runtimeRef.current?.setViewVector([0,1,1])} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setViewVector([0,1,1]);}}><circle cx="29" cy="41" r="4.5" className="lycium-3d-cube-edge"/></g>
        <g role="button" tabIndex={0} aria-label="Top-right edge view" onClick={()=>runtimeRef.current?.setViewVector([1,1,0])} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setViewVector([1,1,0]);}}><circle cx="70" cy="41" r="4.5" className="lycium-3d-cube-edge"/></g>
        <g role="button" tabIndex={0} aria-label="Front-right edge view" onClick={()=>runtimeRef.current?.setViewVector([1,0,1])} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setViewVector([1,0,1]);}}><circle cx="50" cy="74" r="4.5" className="lycium-3d-cube-edge"/></g>
        <g role="button" tabIndex={0} aria-label="Top-front-right corner view" onClick={()=>runtimeRef.current?.setViewVector([1,1,1])} onKeyDown={event=>{if(event.key==="Enter"||event.key===" ")runtimeRef.current?.setViewVector([1,1,1]);}}><circle cx="50" cy="53" r="4.5" className="lycium-3d-cube-corner"/></g>
      </svg>
      <div className="lycium-3d-orbit-hint">Drag to orbit · right drag to pan · scroll to zoom</div>
      <div className="lycium-3d-viewport-mode"><span>{transformMode==="select"?<Move3D size={13}/>:transformMode==="rotate"?<Rotate3D size={13}/>:<Move3D size={13}/>}</span>{editMode?`Edit · ${editMode}`:transformMode==="select"?"Object selection":transformMode[0]!.toUpperCase()+transformMode.slice(1)}{shading==="material"?" · Material preview":shading==="solid"?" · Solid":" · Wireframe"}</div>
    </>}
  </div>;
}
