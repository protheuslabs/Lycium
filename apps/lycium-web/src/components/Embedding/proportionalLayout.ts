export type ProportionalFit = { scale: number; width: number; height: number; left: number; top: number };

export function fitProportionally(availableWidth: number, availableHeight: number, logicalWidth: number, logicalHeight: number): ProportionalFit {
  if (![availableWidth, availableHeight, logicalWidth, logicalHeight].every(Number.isFinite) || availableWidth <= 0 || availableHeight <= 0 || logicalWidth <= 0 || logicalHeight <= 0) {
    return { scale: 0, width: 0, height: 0, left: 0, top: 0 };
  }
  const scale = Math.min(availableWidth / logicalWidth, availableHeight / logicalHeight);
  const width = logicalWidth * scale, height = logicalHeight * scale;
  return { scale, width, height, left: (availableWidth - width) / 2, top: (availableHeight - height) / 2 };
}
