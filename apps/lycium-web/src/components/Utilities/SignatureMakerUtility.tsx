"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import "./studentUtilities.css";

export function SignatureMakerUtility() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#0f172a");
  const [hasInk, setHasInk] = useState(false);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
    setHasInk(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "signature.png";
    a.click();
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
          <span>Ink color</span>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <div className="utility-row-actions">
          <button type="button" className="utility-chip" onClick={clear}><RotateCcw size={13} /> Clear</button>
          <button type="button" className="utility-primary-button" disabled={!hasInk} onClick={downloadPng}>
            <Download size={14} /> Download PNG
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={600}
        height={200}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDrawing(false)}
        onPointerLeave={() => setDrawing(false)}
        style={{
          width: "100%",
          height: 180,
          background: "#ffffff",
          border: "1px solid var(--lycium-color-border)",
          borderRadius: 10,
          touchAction: "none",
          cursor: "crosshair",
        }}
      />
      <small>Draw your signature above. Exports a transparent PNG locally in your browser.</small>
    </div>
  );
}
