import type { DragEvent } from "react";

const selectionType = "application/x-lycium-selection";

export function startExplorerDrag(event: DragEvent, path: string, selected: string[]) {
  const paths = selected.includes(path) ? selected : [path];
  event.dataTransfer.setData(selectionType, JSON.stringify(paths));
  event.dataTransfer.effectAllowed = "move";
}

export function readExplorerDrop(event: DragEvent): string[] {
  try {
    const paths: unknown = JSON.parse(event.dataTransfer.getData(selectionType));
    return Array.isArray(paths) && paths.length <= 512 && paths.every(path => typeof path === "string") ? paths : [];
  } catch { return []; }
}
