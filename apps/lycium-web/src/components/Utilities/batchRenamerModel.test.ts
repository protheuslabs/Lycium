import { describe, expect, it } from "vitest";
import { buildRenamePlan } from "./batchRenamerModel";

describe("batch rename plan", () => {
  it("preserves extensions and adds stable sequence numbers", () => { expect(buildRenamePlan(["Lecture 1.pdf", ".env"], "course/", " ", "-")).toEqual([{ originalName: "Lecture 1.pdf", nextName: "course-Lecture-1-1.pdf" }, { originalName: ".env", nextName: "course-.env-2" }]); });
  it("prevents path components and caps batch size", () => {
    expect(buildRenamePlan(["../../secret.txt"], "../", "", "")[0]?.nextName).not.toContain("/");
    expect(() => buildRenamePlan(Array.from({ length: 501 }, (_, i) => `${i}.txt`), "", "", "")).toThrow(/500/);
  });
});
