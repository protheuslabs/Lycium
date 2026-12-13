"use client";

import React, { useState } from "react";

interface ArchNode {
  id: string;
  kind: "Client" | "API" | "Service" | "Database" | "Cache";
  x: number;
  y: number;
}

export function ArchitectureDesignerUtility() {
  const [nodes, setNodes] = useState<ArchNode[]>([
    { id: "1", kind: "Client", x: 50, y: 120 },
    { id: "2", kind: "API", x: 220, y: 120 },
    { id: "3", kind: "Database", x: 400, y: 120 },
  ]);
  const [edges, setEdges] = useState<Array<[string, string]>>([
    ["1", "2"],
    ["2", "3"],
  ]);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const addNode = (kind: ArchNode["kind"]) => {
    setNodes((p) => [...p, { id: crypto.randomUUID(), kind, x: 100 + p.length * 25, y: 200 }]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        {(["Client", "API", "Service", "Database", "Cache"] as const).map((k) => (
          <button key={k} type="button" onClick={() => addNode(k)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700">
            + {k}
          </button>
        ))}
        <span className="ml-auto text-xs text-neutral-500">
          {connectFrom ? "Click target node to connect" : "Drag to move · Click two nodes to connect"}
        </span>
      </div>

      <div
        className="relative h-96 w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
        onMouseMove={(e) => {
          if (!draggingId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(10, Math.min(rect.width - 100, e.clientX - rect.left - 45));
          const y = Math.max(10, Math.min(rect.height - 40, e.clientY - rect.top - 18));
          setNodes((p) => p.map((n) => (n.id === draggingId ? { ...n, x, y } : n)));
        }}
        onMouseUp={() => setDraggingId(null)}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {edges.map(([from, to], i) => {
            const a = nodes.find((n) => n.id === from);
            const b = nodes.find((n) => n.id === to);
            if (!a || !b) return null;
            return <line key={i} x1={a.x + 48} y1={a.y + 18} x2={b.x + 48} y2={b.y + 18} stroke="#3b82f6" strokeWidth={2} />;
          })}
        </svg>

        {nodes.map((n) => (
          <div
            key={n.id}
            onMouseDown={() => setDraggingId(n.id)}
            onClick={() => {
              if (!connectFrom) setConnectFrom(n.id);
              else if (connectFrom !== n.id) {
                setEdges((p) => [...p, [connectFrom, n.id]]);
                setConnectFrom(null);
              } else setConnectFrom(null);
            }}
            style={{ left: n.x, top: n.y }}
            className={`absolute cursor-move select-none rounded-lg border px-4 py-2 text-xs font-semibold shadow-sm ${
              connectFrom === n.id
                ? "border-blue-500 bg-blue-600 text-white"
                : "border-neutral-300 bg-white text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            }`}
          >
            {n.kind}
          </div>
        ))}
      </div>
    </div>
  );
}
