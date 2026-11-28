export type SandboxViewport = { zoom: number; panX: number; panY: number };
export type SandboxPoint = { x: number; y: number };
export type SandboxSize = { width: number; height: number };
export type SandboxBounds = { minX: number; minY: number; maxX: number; maxY: number };

export const DEFAULT_SANDBOX_VIEWPORT: SandboxViewport = { zoom: 1, panX: 0, panY: 0 };

export function worldToScreen(point: SandboxPoint, viewport: SandboxViewport, size: SandboxSize): SandboxPoint {
  return { x: size.width / 2 + viewport.panX + point.x * viewport.zoom, y: size.height / 2 + viewport.panY + point.y * viewport.zoom };
}

export function screenToWorld(point: SandboxPoint, viewport: SandboxViewport, size: SandboxSize): SandboxPoint {
  return { x: (point.x - size.width / 2 - viewport.panX) / viewport.zoom, y: (point.y - size.height / 2 - viewport.panY) / viewport.zoom };
}

export function zoomAtPoint(viewport: SandboxViewport, nextZoom: number, anchor: SandboxPoint, size: SandboxSize): SandboxViewport {
  const world = screenToWorld(anchor, viewport, size);
  const zoom = Math.max(.2, Math.min(5, nextZoom));
  return { zoom, panX: anchor.x - size.width / 2 - world.x * zoom, panY: anchor.y - size.height / 2 - world.y * zoom };
}

export function fitViewport(bounds: SandboxBounds, size: SandboxSize, padding = 48, limits = { min: .2, max: 3 }): SandboxViewport {
  const width = Math.max(1, bounds.maxX - bounds.minX), height = Math.max(1, bounds.maxY - bounds.minY);
  const zoom = Math.max(limits.min, Math.min(limits.max, (size.width - padding * 2) / width, (size.height - padding * 2) / height));
  const centerX = (bounds.minX + bounds.maxX) / 2, centerY = (bounds.minY + bounds.maxY) / 2;
  return { zoom, panX: -centerX * zoom, panY: -centerY * zoom };
}
