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
