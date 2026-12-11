"use client";

import React, { useState } from "react";

interface UiElement {
  id: string;
  kind: "card" | "button" | "input" | "heading";
  x: number;
  y: number;
  label: string;
  bg: string;
}

export function UiDesignerUtility() {
  const [elements, setElements] = useState<UiElement[]>([
    { id: "1", kind: "heading", x: 40, y: 30, label: "Sign In", bg: "transparent" },
    { id: "2", kind: "input", x: 40, y: 80, label: "Email address", bg: "#ffffff" },
    { id: "3", kind: "button", x: 40, y: 140, label: "Continue", bg: "#2563eb" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>("3");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const selected = elements.find((e) => e.id === selectedId) ?? null;

  const addEl = (kind: UiElement["kind"]) => {
    const id = crypto.randomUUID();
    setElements((p) => [
      ...p,
      { id, kind, x: 60, y: 60 + p.length * 25, label: kind === "button" ? "Button" : kind === "input" ? "Placeholder" : kind === "heading" ? "Heading" : "Card", bg: kind === "button" ? "#2563eb" : "#ffffff" },
    ]);
    setSelectedId(id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
        {(["heading", "input", "button", "card"] as const).map((k) => (
          <button key={k} type="button" onClick={() => addEl(k)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium capitalize dark:border-neutral-700">
            + {k}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div
          className="relative h-96 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 md:col-span-3 dark:border-neutral-800 dark:bg-neutral-950"
          onMouseMove={(e) => {
            if (!draggingId) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.max(8, Math.min(rect.width - 120, e.clientX - rect.left - 40));
            const y = Math.max(8, Math.min(rect.height - 40, e.clientY - rect.top - 16));
            setElements((p) => p.map((el) => (el.id === draggingId ? { ...el, x, y } : el)));
          }}
          onMouseUp={() => setDraggingId(null)}
        >
          {elements.map((el) => (
            <div
              key={el.id}
              onMouseDown={() => { setDraggingId(el.id); setSelectedId(el.id); }}
              style={{ left: el.x, top: el.y, background: el.bg }}
              className={`absolute cursor-move select-none ${selectedId === el.id ? "ring-2 ring-blue-500" : ""} ${
                el.kind === "button"
                  ? "rounded-lg px-4 py-2 text-xs font-semibold text-white"
                  : el.kind === "input"
                  ? "w-56 rounded-lg border border-neutral-300 px-3 py-2 text-xs text-neutral-500"
                  : el.kind === "heading"
                  ? "text-xl font-bold text-neutral-900 dark:text-white"
                  : "h-28 w-56 rounded-xl border border-neutral-300 p-3 text-xs text-neutral-700"
              }`}
            >
              {el.label}
            </div>
          ))}
        </div>

        <aside className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <div className="font-semibold uppercase tracking-wide text-neutral-500">Properties</div>
          {selected ? (
            <div className="space-y-2">
              <label className="block">Label<input type="text" value={selected.label} onChange={(e) => setElements((p) => p.map((x) => (x.id === selected.id ? { ...x, label: e.target.value } : x)))} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-800" /></label>
              <label className="block">Background<input type="color" value={selected.bg === "transparent" ? "#ffffff" : selected.bg} onChange={(e) => setElements((p) => p.map((x) => (x.id === selected.id ? { ...x, bg: e.target.value } : x)))} className="mt-1 block h-8 w-full cursor-pointer" /></label>
              <button type="button" onClick={() => { setElements((p) => p.filter((x) => x.id !== selected.id)); setSelectedId(null); }} className="w-full rounded border border-rose-300 py-1 text-rose-600">Delete</button>
            </div>
          ) : (
            <p className="text-neutral-500">Select an element.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
