"use client";

import React, { useState } from "react";

interface DiagramNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

interface DiagramEdge {
  from: string;
  to: string;
}

export function DiagramStudioUtility() {
  const [nodes, setNodes] = useState<DiagramNode[]>([
    { id: "1", label: "Start", x: 80, y: 80 },
    { id: "2", label: "Process", x: 280, y: 80 },
    { id: "3", label: "Finish", x: 480, y: 80 },
  ]);
  const [edges, setEdges] = useState<DiagramEdge[]>([
    { from: "1", to: "2" },
    { from: "2", to: "3" },
  ]);
  const [label, setLabel] = useState("");
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const addNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setNodes((prev) => [...prev, { id: crypto.randomUUID(), label: label.trim(), x: 120 + prev.length * 30, y: 180 }]);
    setLabel("");
  };

  const handleNodeClick = (id: string) => {
    if (!connectFrom) {
      setConnectFrom(id);
    } else if (connectFrom !== id) {
      setEdges((prev) => [...prev, { from: connectFrom, to: id }]);
      setConnectFrom(null);
    } else {
      setConnectFrom(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={addNode} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="Node label..."
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Add Node
        </button>
        <span className="text-xs text-neutral-500">
          {connectFrom ? "Click target node to connect..." : "Drag nodes to move · Click two nodes to connect"}
        </span>
      </form>

      <div
        className="relative h-96 w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
        onMouseMove={(e) => {
          if (!draggingId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(20, Math.min(rect.width - 100, e.clientX - rect.left - 45));
          const y = Math.max(20, Math.min(rect.height - 40, e.clientY - rect.top - 18));
          setNodes((prev) => prev.map((n) => (n.id === draggingId ? { ...n, x, y } : n)));
        }}
        onMouseUp={() => setDraggingId(null)}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {edges.map((edge, i) => {
            const a = nodes.find((n) => n.id === edge.from);
            const b = nodes.find((n) => n.id === edge.to);
            if (!a || !b) return null;
            return <line key={i} x1={a.x + 50} y1={a.y + 18} x2={b.x + 50} y2={b.y + 18} stroke="#3b82f6" strokeWidth={2} />;
          })}
        </svg>

        {nodes.map((n) => (
          <div
            key={n.id}
            onMouseDown={() => setDraggingId(n.id)}
            onClick={() => handleNodeClick(n.id)}
            style={{ left: n.x, top: n.y }}
            className={`absolute cursor-move select-none rounded-lg border px-4 py-2 text-xs font-semibold shadow-sm ${
              connectFrom === n.id
                ? "border-blue-500 bg-blue-600 text-white"
                : "border-neutral-300 bg-white text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            }`}
          >
            {n.label}
          </div>
        ))}
      </div>
    </div>
  );
}
