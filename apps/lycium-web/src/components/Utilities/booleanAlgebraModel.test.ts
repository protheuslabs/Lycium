import { describe, expect, it } from "vitest";
import { analyzeBooleanExpression } from "./booleanAlgebraModel";

describe("boolean algebra model", () => {
  it("generates complete truth tables and minterms", () => {
    const res = analyzeBooleanExpression("A XOR B");
    expect(res.variables).toEqual(["A", "B"]);
    expect(res.minterms).toEqual([1, 2]);
    expect(res.maxterms).toEqual([0, 3]);
    expect(res.canonicalSop).toBe("Σm(1, 2)");
  });

  it("minimizes redundant terms via Quine-McCluskey", () => {
    const res = analyzeBooleanExpression("(A AND B) OR (A AND NOT B)");
    expect(res.minterms).toEqual([2, 3]);
    expect(res.simplifiedSop).toBe("A");
  });

  it("supports implication, negation, and detects tautologies", () => {
    const res = analyzeBooleanExpression("(A -> B) OR A");
    expect(res.minterms).toEqual([0, 1, 2, 3]);
    expect(res.simplifiedSop).toBe("1");
  });
});
