import { describe, expect, it } from "vitest";
import { parseTabSeparatedTable } from "./markdownTableModel";
import { compareDigest } from "./fileChecksumModel";

describe("tab-separated tables", () => {
  it("preserves empty cells and handles Windows newlines", () => {
    expect(parseTabSeparatedTable("Name\tScore\r\nAda\t\r\n")).toEqual([["Name", "Score"], ["Ada", ""]]);
  });
  it("rejects uneven or oversized tables", () => {
    expect(() => parseTabSeparatedTable("A\tB\nC")).toThrow("rectangular");
    expect(() => parseTabSeparatedTable(Array(51).fill("x").join("\t"))).toThrow("rectangular");
    expect(() => parseTabSeparatedTable("")).toThrow();
  });
});

describe("digest comparison", () => {
  it("validates length and compares case-insensitively for both algorithms", () => {
    const digest = "a".repeat(128);
    expect(compareDigest(digest.toUpperCase(), digest, 128)).toBe("match");
    expect(compareDigest(digest, "b".repeat(128), 128)).toBe("mismatch");
    expect(compareDigest(digest, digest, 64)).toBe("invalid");
    expect(compareDigest("z".repeat(64), "z".repeat(64), 64)).toBe("invalid");
  });
});
