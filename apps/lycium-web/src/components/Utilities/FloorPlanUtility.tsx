"use client";

import React, { useState } from "react";

interface FloorItem {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function FloorPlanUtility() {
  const [items, setItems] = useState<FloorItem[]>([
    { id: "1", label: "Desk (5x2 ft)", x: 40, y: 40, w: 120, h: 55 },
    { id: "2", label: "Bed (6x4 ft)", x: 240, y: 80, w: 150, h: 100 },
  ]);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const addItem = (label: string, w: number, h: number) => {
    setItems((p) => [...p, { id: crypto.randomUUID(), label, x: 60, y: 60, w, h }]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        <button type="button" onClick={() => addItem("Desk", 120, 55)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Desk</button>
        <button type="button" onClick={() => addItem("Sofa", 140, 65)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Sofa</button>
        <button type="button" onClick={() => addItem("Table", 90, 90)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Table</button>
        <button type="button" onClick={() => addItem("Wall", 160, 14)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">+ Wall</button>
      </div>

      <div
        className="relative h-96 w-full overflow-hidden rounded-xl border border-neutral-300 bg-white dark:border-neutral-800 dark:bg-neutral-950"
        style={{ backgroundImage: "radial-gradient(#a3a3a3 1px, transparent 1px)", backgroundSize: "20px 20px" }}
        onMouseMove={(e) => {
          if (!draggingId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(0, Math.min(rect.width - 80, e.clientX - rect.left - 40));
          const y = Math.max(0, Math.min(rect.height - 40, e.clientY - rect.top - 20));
          setItems((p) => p.map((it) => (it.id === draggingId ? { ...it, x, y } : it)));
        }}
        onMouseUp={() => setDraggingId(null)}
      >
        {items.map((it) => (
          <div
            key={it.id}
            onMouseDown={() => setDraggingId(it.id)}
            style={{ left: it.x, top: it.y, width: it.w, height: it.h }}
            className="absolute flex cursor-move select-none items-center justify-center rounded border border-blue-500 bg-blue-500/15 text-[11px] font-semibold text-neutral-900 dark:text-neutral-100"
          >
            {it.label}
          </div>
        ))}
      </div>
    </div>
  );
}
