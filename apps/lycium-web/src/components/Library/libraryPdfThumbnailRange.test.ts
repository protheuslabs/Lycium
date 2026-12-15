import { describe, expect, it } from "vitest";
import { getVirtualThumbnailRows } from "./libraryPdfThumbnailRange";

describe("getVirtualThumbnailRows", () => {
  it("renders the first rows plus bounded overscan", () => {
    expect(getVirtualThumbnailRows(400, 0, 520, 260, 2)).toEqual({ startRow: 0, endRow: 4 });
  });

  it("tracks a distant scroll position without mounting preceding rows", () => {
    expect(getVirtualThumbnailRows(2500, 260 * 1000, 520, 260, 2)).toEqual({ startRow: 998, endRow: 1004 });
  });

  it("clamps the final rows to the document boundary", () => {
    expect(getVirtualThumbnailRows(5, 260 * 4, 520, 260, 2)).toEqual({ startRow: 2, endRow: 5 });
  });

  it("handles empty documents and invalid row dimensions", () => {
    expect(getVirtualThumbnailRows(0, 0, 400, 260)).toEqual({ startRow: 0, endRow: 0 });
    expect(getVirtualThumbnailRows(10, 0, 400, 0)).toEqual({ startRow: 0, endRow: 0 });
  });
});
