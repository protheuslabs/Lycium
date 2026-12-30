import { describe, expect, it } from "vitest";
import { buildRenamePlan } from "./batchRenamerModel";

describe("batch rename plan", () => {
  it("preserves extensions and adds stable sequence numbers", () => { expect(buildRenamePlan(["Lecture 1.pdf", ".env"], "course/", " ", "-")).toEqual([{ originalName: "Lecture 1.pdf", nextName: "course-Lecture-1-1.pdf" }, { originalName: ".env", nextName: "course-.env-2" }]); });
  it("prevents path components and caps batch size", () => {
    expect(buildRenamePlan(["../../secret.txt"], "../", "", "")[0]?.nextName).not.toContain("/");
    expect(() => buildRenamePlan(Array.from({ length: 501 }, (_, i) => `${i}.txt`), "", "", "")).toThrow(/500/);
  });
});

it("starts at a requested sequence number and rejects invalid starts", () => {
  expect(buildRenamePlan(["a.txt", "b.txt"], "", "", "", "original", 0).map(row => row.nextName)).toEqual(["a-0.txt", "b-1.txt"]);
  expect(() => buildRenamePlan(["a.txt"], "", "", "", "original", -1)).toThrow(/starting number/);
  expect(() => buildRenamePlan(["a.txt"], "", "", "", "original", 1.5)).toThrow(/starting number/);
});

it("pads sequence numbers without truncating larger values", () => {
  expect(buildRenamePlan(["a.txt","b.txt"], "", "", "", "original", 99, 3).map(r => r.nextName)).toEqual(["a-099.txt","b-100.txt"]);
  expect(() => buildRenamePlan(["a.txt"], "", "", "", "original", 1, 0)).toThrow(/digits/);
});
it("supports renaming without enumeration while detecting collisions and empty stems", () => {
  expect(buildRenamePlan(["Lecture 1.pdf"], "", " ", "-", "original", NaN, 1, false)[0]?.nextName).toBe("Lecture-1.pdf");
  expect(() => buildRenamePlan(["A.txt","a.txt"], "", "", "", "lower", 1, 1, false)).toThrow(/duplicate/);
  expect(() => buildRenamePlan(["a.txt"], "", "a", "", "original", 1, 1, false)).toThrow(/nonempty/);
});

it("lets users independently control matching case and occurrence scope", () => {
  const run = (caseSensitive: boolean, allOccurrences: boolean) => buildRenamePlan(["Alpha-alpha-alpha.txt"], "", "alpha", "X", "original", 1, 1, false, {caseSensitive, allOccurrences})[0]?.nextName;
  expect(run(true, true)).toBe("Alpha-X-X.txt");
  expect(run(true, false)).toBe("Alpha-X-alpha.txt");
  expect(run(false, false)).toBe("X-alpha-alpha.txt");
  expect(run(false, true)).toBe("X-X-X.txt");
});
it("uses literal search and replacement even when case is ignored, and keeps collisions safe", () => {
  expect(buildRenamePlan(["a.B+a.b+.TXT"], "", "b+", "$&", "original", 1, 1, false, {caseSensitive:false})[0]?.nextName).toBe("a.$&a.$&.TXT");
  expect(buildRenamePlan(["Ä-ä.txt"], "", "ä", "x", "original", 1, 1, false, {caseSensitive:false, allOccurrences:false})[0]?.nextName).toBe("x-ä.txt");
  expect(() => buildRenamePlan(["aB.txt","ab.txt"], "", "b", "x", "original", 1, 1, false, {caseSensitive:false})).toThrow(/duplicate/);
});

it("rejects nonportable names and byte limits before producing an archive", () => {
  const rename = (name: string, prefix = "") => buildRenamePlan([name], prefix, "", "", "original", 1, 1, false);
  expect(() => rename("CON.txt")).toThrow(/Windows/);
  expect(() => rename("file?.txt")).toThrow(/Windows/);
  expect(() => rename("file.txt ")).toThrow(/Windows/);
  expect(() => rename("é".repeat(120) + ".txt", "long-prefix-12345")).toThrow(/255 UTF-8/);
  expect(() => buildRenamePlan(["é.txt", "e\u0301.txt"], "", "", "", "original", 1, 1, false)).toThrow(/duplicate/);
});
