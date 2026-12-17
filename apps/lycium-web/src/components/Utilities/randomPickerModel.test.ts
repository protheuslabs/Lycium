import { describe, expect, it } from "vitest";
import { groupEntries, shuffleEntries } from "./randomPickerModel";

describe("random picker", () => {
  it("shuffles without mutating or losing duplicate entries", () => {
    const entries = ["A", "B", "A", "C"];
    expect(shuffleEntries(entries, () => 0)).toEqual(["B", "A", "C", "A"]);
    expect(entries).toEqual(["A", "B", "A", "C"]);
    expect(() => shuffleEntries(entries, () => 1)).toThrow();
  });
  it("balances groups without exceeding the requested size", () => {
    expect(groupEntries([1, 2, 3, 4, 5], 2, true)).toEqual([[1, 2], [3, 4], [5]]);
    expect(groupEntries([1, 2, 3, 4, 5], 4, true)).toEqual([[1, 2, 3], [4, 5]]);
    expect(groupEntries([1, 2, 3, 4, 5], 4, false)).toEqual([[1, 2, 3, 4], [5]]);
    expect(() => groupEntries([1], 2.5, true)).toThrow();
  });
});
