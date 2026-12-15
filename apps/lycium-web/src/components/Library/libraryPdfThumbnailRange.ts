export function getVirtualThumbnailRows(
  rowCount: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  overscanRows = 2,
): { startRow: number; endRow: number } {
  const totalRows = Math.max(0, Math.floor(rowCount));
  if (!totalRows || rowHeight <= 0) return { startRow: 0, endRow: 0 };

  const firstVisibleRow = Math.floor(Math.max(0, scrollTop) / rowHeight);
  const visibleRows = Math.max(1, Math.ceil(Math.max(0, viewportHeight) / rowHeight));
  const overscan = Math.max(0, Math.floor(overscanRows));
  return {
    startRow: Math.max(0, firstVisibleRow - overscan),
    endRow: Math.min(totalRows, firstVisibleRow + visibleRows + overscan),
  };
}
