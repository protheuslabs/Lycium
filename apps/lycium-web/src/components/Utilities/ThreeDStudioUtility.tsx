"use client";

import React, { useEffect, useRef, useState } from "react";

type Shape3D = "cube" | "pyramid";

export function ThreeDStudioUtility() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shape, setShape] = useState<Shape3D>("cube");
  const [speed, setSpeed] = useState(0.02);
  const [color, setColor] = useState("#3b82f6");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let angle = 0;
    let raf = 0;

    const cubeVerts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const cubeEdges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const pyrVerts = [
      [0, -1.2, 0], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1],
    ];
    const pyrEdges = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [1, 2], [2, 3], [3, 4], [4, 1],
    ];

    const render = () => {
      ctx.fillStyle = "#101010";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const verts = shape === "cube" ? cubeVerts : pyrVerts;
      const edges = shape === "cube" ? cubeEdges : pyrEdges;

      const projected = verts.map(([x, y, z]) => {
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const rx = x * cosA - z * sinA;
        const rz = x * sinA + z * cosA;
        const ry = y * Math.cos(angle * 0.6) - rz * Math.sin(angle * 0.6);
        const fz = y * Math.sin(angle * 0.6) + rz * Math.cos(angle * 0.6) + 4;
        const scale = 220 / fz;
        return [canvas.width / 2 + rx * scale, canvas.height / 2 + ry * scale];
      });

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of edges) {
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
      }
      ctx.stroke();

      angle += speed;
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [shape, speed, color]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
        <select value={shape} onChange={(e) => setShape(e.target.value as Shape3D)} className="rounded border border-neutral-300 bg-neutral-50 px-2.5 py-1.5 dark:border-neutral-700 dark:bg-neutral-800">
          <option value="cube">Cube</option>
          <option value="pyramid">Pyramid</option>
        </select>
        <label className="flex items-center gap-2">
          Speed
          <input type="range" min={0} max={0.08} step={0.005} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <label className="flex items-center gap-2">
          Wireframe
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-10 cursor-pointer rounded" />
        </label>
      </div>

      <canvas ref={canvasRef} width={640} height={360} className="w-full rounded-xl border border-neutral-800 bg-[#101010]" />
    </div>
  );
}
