"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Undo2, Redo2 } from "lucide-react";

type Point = { x: number; y: number };
type Stroke = { color: string; width: number; points: Point[] };

export function SignatureMakerUtility() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const redoStrokes = useRef<Stroke[]>([]);
  const [redoCount, setRedoCount] = useState(0);
  const [crop, setCrop] = useState(false);
  const [color, setColor] = useState("#0f172a");
  const [width, setWidth] = useState(3);
  const [count, setCount] = useState(0);
  const point = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * event.currentTarget.width / rect.width, y: (event.clientY - rect.top) * event.currentTarget.height / rect.height };
  };
  const draw = (stroke: Stroke) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !stroke.points.length) return;
    ctx.strokeStyle = stroke.color; ctx.fillStyle = stroke.color; ctx.lineWidth = stroke.width; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const first = stroke.points[0]!;
    if (stroke.points.length === 1) { ctx.beginPath(); ctx.arc(first.x, first.y, stroke.width / 2, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(first.x, first.y);
    stroke.points.slice(1).forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke();
  };
  const redraw = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    strokes.current.forEach(draw);
    if (active.current) draw(active.current.stroke);
  };
  const finish = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (active.current?.pointer !== event.pointerId) return;
    const final = point(event);
    const last = active.current.stroke.points.at(-1);
    if (!last || last.x !== final.x || last.y !== final.y) active.current.stroke.points.push(final);
    strokes.current.push(active.current.stroke); redoStrokes.current = []; setRedoCount(0); active.current = null; setCount(strokes.current.length); redraw();
  };
  const cancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (active.current?.pointer !== event.pointerId) return;
    active.current = null;
    redraw();
  };
  const download = () => {
    let source = canvasRef.current;
    if (!source) return;
    if (crop) {
      const pixels = source.getContext("2d")?.getImageData(0, 0, source.width, source.height).data;
      if (!pixels) return;
      let left = source.width, right = -1, top = source.height, bottom = -1;
      for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) if (pixels[(y * source.width + x) * 4 + 3]) {
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      if (right < left) return;
      const cropped = document.createElement("canvas"); cropped.width = right - left + 1; cropped.height = bottom - top + 1;
      cropped.getContext("2d")?.drawImage(source, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
      source = cropped;
    }
    source.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = "signature.png"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };
  return <div className="grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="inline-flex items-center gap-2 text-sm">Ink <input type="color" value={color} onChange={event => setColor(event.target.value)}/></label>
      <label className="inline-flex items-center gap-2 text-sm">Width <input type="range" min={1} max={10} value={width} onChange={event => setWidth(Number(event.target.value))}/><output>{width}px</output></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="utility-chip" disabled={!count} onClick={() => { const stroke = strokes.current.pop(); if (stroke) redoStrokes.current.push(stroke); setRedoCount(redoStrokes.current.length); setCount(strokes.current.length); redraw(); }}><Undo2 size={14}/> Undo</button>
        <button type="button" className="utility-chip" disabled={!redoCount} onClick={() => { const stroke = redoStrokes.current.pop(); if (stroke) strokes.current.push(stroke); setRedoCount(redoStrokes.current.length); setCount(strokes.current.length); redraw(); }}><Redo2 size={14}/> Redo</button>
        <button type="button" className="utility-chip" disabled={!count && !redoCount} onClick={() => { redoStrokes.current = []; setRedoCount(0); strokes.current = []; active.current = null; setCount(0); redraw(); }}><RotateCcw size={14}/> Clear</button>
        <button type="button" className="utility-primary-button" disabled={!count} onClick={download}><Download size={14}/> PNG</button>
      </div>
    </div>
    <canvas ref={canvasRef} width={900} height={300} aria-label="Signature drawing area"
      className="w-full rounded-xl border bg-white" style={{ touchAction: "none", cursor: "crosshair" }}
      onPointerDown={event => {
        if (active.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        active.current = { pointer: event.pointerId, stroke: { color, width, points: [point(event)] } }; redraw();
      }}
      onPointerMove={event => {
        if (active.current?.pointer !== event.pointerId) return;
        active.current.stroke.points.push(point(event)); redraw();
      }}
      onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}/>
    <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={crop} onChange={event => setCrop(event.target.checked)}/> Trim transparent margins on export</label>
    <small>Draw with a mouse, pen or touch. The PNG has a transparent background.</small>
  </div>;
}
