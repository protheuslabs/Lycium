/** Preserve aspect ratio; a maximum edge never enlarges the source. */
export function imageConversionDimensions(width: number, height: number, maxEdge: string) {
  const scale = maxEdge === "original" ? 1 : Math.min(1, Number(maxEdge) / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
