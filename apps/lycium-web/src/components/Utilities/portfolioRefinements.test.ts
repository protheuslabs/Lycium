import { describe, expect, it } from "vitest";
import { code39Checksum, encodeCode39 } from "./barcodeModel";
import { buildRenamePlan } from "./batchRenamerModel";
import { groupEntries, shuffleEntries } from "./randomPickerModel";

describe("utility portfolio refinements", () => {
  it("computes Code 39 modulo-43 check characters", () => {
    expect(code39Checksum("CODE39")).toBe("W");
    expect(code39Checksum("a")).toBe("A");
    expect(() => code39Checksum("*")).toThrow();
    expect(encodeCode39("A" + code39Checksum("A")).length).toBeGreaterThan(0);
  });
  it("changes filename stems without changing extensions", () => {
    expect(buildRenamePlan(["Mixed File.PDF"], "p-", " ", "-", "lower")[0]?.nextName).toBe("p-mixed-file-1.PDF");
    expect(buildRenamePlan(["Mixed File.PDF"], "", "", "", "upper")[0]?.nextName).toBe("MIXED FILE-1.PDF");
  });
  it("shuffles without mutating and balances groups within the requested maximum", () => {
    const input = [1, 2, 3, 4, 5];
    expect(shuffleEntries(input, () => 0)).toEqual([2, 3, 4, 5, 1]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(groupEntries(shuffleEntries(input, () => 0), 3, true)).toEqual([[2, 3, 4], [5, 1]]);
    expect(groupEntries([], 2, true)).toEqual([]);
    expect(() => groupEntries(input, 1, true)).toThrow();
    expect(() => shuffleEntries(input, () => 1)).toThrow();
  });
});
