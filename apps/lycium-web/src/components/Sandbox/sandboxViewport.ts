export type SandboxViewport = { zoom: number; panX: number; panY: number };
export type SandboxPoint = { x: number; y: number };
export type SandboxSize = { width: number; height: number };
export type CanvasWheelAction = "none" | "zoom" | "pan-horizontal";

/** Preserve ordinary page scrolling and Ctrl/Meta browser zoom; Alt opts into canvas control. */
export function canvasWheelAction(modifiers: Pick<WheelEvent, "altKey" | "shiftKey" | "ctrlKey" | "metaKey">): CanvasWheelAction {
  if (!modifiers.altKey || modifiers.ctrlKey || modifiers.metaKey) return "none";
  return modifiers.shiftKey ? "pan-horizontal" : "zoom";
}
export type SandboxBounds = { minX: number; minY: number; maxX: number; maxY: number };

export const DEFAULT_SANDBOX_VIEWPORT: SandboxViewport = { zoom: 1, panX: 0, panY: 0 };
export const SANDBOX_ZOOM_LIMITS = { min: .3, max: 4 } as const;

export function worldToScreen(point: SandboxPoint, viewport: SandboxViewport, size: SandboxSize): SandboxPoint {
  return { x: size.width / 2 + viewport.panX + point.x * viewport.zoom, y: size.height / 2 + viewport.panY + point.y * viewport.zoom };
}

export function screenToWorld(point: SandboxPoint, viewport: SandboxViewport, size: SandboxSize): SandboxPoint {
  return { x: (point.x - size.width / 2 - viewport.panX) / viewport.zoom, y: (point.y - size.height / 2 - viewport.panY) / viewport.zoom };
}

export function zoomAtPoint(viewport: SandboxViewport, nextZoom: number, anchor: SandboxPoint, size: SandboxSize): SandboxViewport {
  const world = screenToWorld(anchor, viewport, size);
  const zoom = Math.max(SANDBOX_ZOOM_LIMITS.min, Math.min(SANDBOX_ZOOM_LIMITS.max, nextZoom));
  return { zoom, panX: anchor.x - size.width / 2 - world.x * zoom, panY: anchor.y - size.height / 2 - world.y * zoom };
}

export function clientPointToCanvas(point: SandboxPoint, bounds: Pick<DOMRect,"left"|"top"|"width"|"height">, size: SandboxSize): SandboxPoint {
  const scale = Math.min(bounds.width / size.width,bounds.height / size.height);
  const offsetX = (bounds.width-size.width*scale)/2,offsetY=(bounds.height-size.height*scale)/2;
  return {x:(point.x-bounds.left-offsetX)/scale,y:(point.y-bounds.top-offsetY)/scale};
}

export function clientDeltaToCanvas(delta: SandboxPoint,bounds:Pick<DOMRect,"width"|"height">,size:SandboxSize):SandboxPoint {
  const scale=Math.min(bounds.width/size.width,bounds.height/size.height);
  return {x:delta.x/scale,y:delta.y/scale};
}

export function zoomViewportFromWheel(viewport: SandboxViewport, deltaY: number, client: SandboxPoint, bounds: Pick<DOMRect,"left"|"top"|"width"|"height">, size: SandboxSize) {
  const factor = Math.exp(-Math.max(-120,Math.min(120,deltaY))*.0018);
  return zoomAtPoint(viewport,viewport.zoom*factor,clientPointToCanvas(client,bounds,size),size);
}

export function zoomViewportBy(viewport: SandboxViewport, factor: number, size: SandboxSize) {
  return zoomAtPoint(viewport,viewport.zoom*factor,{x:size.width/2,y:size.height/2},size);
}

export function fitViewport(bounds: SandboxBounds, size: SandboxSize, padding = 48, limits = { min: .2, max: 3 }): SandboxViewport {
  const width = Math.max(1, bounds.maxX - bounds.minX), height = Math.max(1, bounds.maxY - bounds.minY);
  const zoom = Math.max(limits.min, Math.min(limits.max, (size.width - padding * 2) / width, (size.height - padding * 2) / height));
  const centerX = (bounds.minX + bounds.maxX) / 2, centerY = (bounds.minY + bounds.maxY) / 2;
  return { zoom, panX: -centerX * zoom, panY: -centerY * zoom };
}
