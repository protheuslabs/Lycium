"use client";

import React, { useState } from "react";

interface VectorShape {
  id: string;
  type: "rect" | "circle" | "text";
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  text?: string;
}

export function VectorStudioUtility() {
  const [shapes, setShapes] = useState<VectorShape[]>([
    { id: "1", type: "rect", x: 60, y: 60, w: 120, h: 80, fill: "#2563eb" },
    { id: "2", type: "circle", x: 260, y: 120, w: 50, h: 50, fill: "#10b981" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>("1");

  const selected = shapes.find((s) => s.id === selectedId) ?? null;

  const addShape = (type: VectorShape["type"]) => {
    const id = crypto.randomUUID();
    const shape: VectorShape =
      type === "rect"
        ? { id, type, x: 100, y: 100, w: 100, h: 70, fill: "#3b82f6" }
        : type === "circle"
        ? { id, type, x: 180, y: 140, w: 45, h: 45, fill: "#f59e0b" }
        : { id, type, x: 120, y: 200, w: 120, h: 24, fill: "#171717", text: "Vector Text" };
    setShapes((prev) => [...prev, shape]);
    setSelectedId(id);
  };

  const exportSvg = () => {
    const body = shapes
      .map((s) => {
        if (s.type === "rect") return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.fill}" />`;
        if (s.type === "circle") return `<circle cx="${s.x}" cy="${s.y}" r="${s.w}" fill="${s.fill}" />`;
        return `<text x="${s.x}" y="${s.y}" fill="${s.fill}" font-family="sans-serif" font-size="20">${s.text ?? ""}</text>`;
      })
      .join("\n  ");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360">\n  ${body}\n</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "vector-design.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex gap-2">
          <button type="button" onClick={() => addShape("rect")} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Rectangle</button>
          <button type="button" onClick={() => addShape("circle")} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Circle</button>
          <button type="button" onClick={() => addShape("text")} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Text</button>
        </div>
        <button type="button" onClick={exportSvg} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
          Export SVG
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="md:col-span-3 overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-800">
          <svg viewBox="0 0 600 360" className="h-80 w-full bg-white">
            {shapes.map((s) => {
              const isSel = s.id === selectedId;
              if (s.type === "rect") {
                return <rect key={s.id} x={s.x} y={s.y} width={s.w} height={s.h} fill={s.fill} stroke={isSel ? "#2563eb" : "none"} strokeWidth={2} onClick={() => setSelectedId(s.id)} className="cursor-pointer" />;
              }
              if (s.type === "circle") {
                return <circle key={s.id} cx={s.x} cy={s.y} r={s.w} fill={s.fill} stroke={isSel ? "#2563eb" : "none"} strokeWidth={2} onClick={() => setSelectedId(s.id)} className="cursor-pointer" />;
              }
              return <text key={s.id} x={s.x} y={s.y} fill={s.fill} fontSize={20} onClick={() => setSelectedId(s.id)} className="cursor-pointer">{s.text}</text>;
            })}
          </svg>
        </div>

        <aside className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <div className="font-semibold uppercase tracking-wide text-neutral-500">Inspector</div>
          {selected ? (
            <div className="space-y-2">
              <label className="block">Fill<input type="color" value={selected.fill} onChange={(e) => setShapes((p) => p.map((x) => (x.id === selected.id ? { ...x, fill: e.target.value } : x)))} className="mt-1 block h-8 w-full cursor-pointer" /></label>
              <label className="block">X<input type="number" value={selected.x} onChange={(e) => setShapes((p) => p.map((x) => (x.id === selected.id ? { ...x, x: Number(e.target.value) || 0 } : x)))} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-800" /></label>
              <label className="block">Y<input type="number" value={selected.y} onChange={(e) => setShapes((p) => p.map((x) => (x.id === selected.id ? { ...x, y: Number(e.target.value) || 0 } : x)))} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-800" /></label>
              <button type="button" onClick={() => { setShapes((p) => p.filter((x) => x.id !== selected.id)); setSelectedId(null); }} className="w-full rounded border border-rose-300 py-1 text-rose-600">Delete</button>
            </div>
          ) : (
            <p className="text-neutral-500">Select a shape on the canvas.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
