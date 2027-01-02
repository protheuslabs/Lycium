import { describe, expect, it } from "vitest";
import { MAX_MATCHING_FILE_BYTES, prioritizeDuplicateGroups, redundantGroupBytes, scanClassification, sizeCountsForFiles, type FileEntry } from "./duplicateFileFinderModel";

describe("duplicate file scan planning", () => {
  it("only skips matching groups above the hash budget rather than unrelated unique or smaller files", () => {
    const huge = MAX_MATCHING_FILE_BYTES + 1;
    const counts = sizeCountsForFiles([{ size: huge }, { size: huge }, { size: 8 }, { size: 8 }, { size: huge + 1 }, { size: MAX_MATCHING_FILE_BYTES }, { size: MAX_MATCHING_FILE_BYTES }]);
    expect(scanClassification(huge, counts)).toBe("oversized");
    expect(scanClassification(8, counts)).toBe("hash");
    expect(scanClassification(huge + 1, counts)).toBe("unique-size");
    expect(scanClassification(MAX_MATCHING_FILE_BYTES, counts)).toBe("hash");
  });
  it("ranks exact groups by reclaimable bytes rather than file size alone", () => {
    const group = (size: number, count: number, hash: string): FileEntry[] => Array.from({ length: count }, (_, i) => ({ size, hash, name: String(i), relativePath: String(i) }));
    const groups = prioritizeDuplicateGroups([group(10, 2, "a"), group(8, 3, "b"), group(100, 1, "c"), group(8, 3, "d")]);
    expect(groups.map(g => g[0]?.hash)).toEqual(["b", "d", "a"]);
    expect(groups.map(redundantGroupBytes)).toEqual([16, 16, 10]);
  });
});
