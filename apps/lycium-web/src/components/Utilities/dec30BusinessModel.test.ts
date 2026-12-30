import { describe, expect, it } from "vitest";
import { proposalScopeValid, restoreBusinessRecord } from "./dec30BusinessModel";

describe("business workflow safeguards", () => {
  it("requires all named proposal fields and at least one deliverable", () => {
    expect(proposalScopeValid("Plan", "Client", [{ label: "Consulting" }])).toBe(true);
    expect(proposalScopeValid(" ", "Client", [{ label: "Consulting" }])).toBe(false);
    expect(proposalScopeValid("Plan", "", [{ label: "Consulting" }])).toBe(false);
    expect(proposalScopeValid("Plan", "Client", [])).toBe(false);
    expect(proposalScopeValid("Plan", "Client", [{ label: " " }])).toBe(false);
  });
  it("restores records at their original position and preserves later changes", () => {
    const a = { id: "a", done: false }, b = { id: "b", done: true }, c = { id: "c", done: false };
    expect(restoreBusinessRecord([a, { ...c, done: true }], { item: b, index: 1 })).toEqual([a, b, { ...c, done: true }]);
    expect(restoreBusinessRecord([a, b], { item: b, index: 1 })).toEqual([a, b]);
    expect(restoreBusinessRecord([], { item: b, index: 3 })).toEqual([b]);
  });
});
