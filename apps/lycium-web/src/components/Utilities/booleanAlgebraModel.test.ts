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

it("finds a minimum four-implicant cover where greedy selected five", () => {
  const result = analyzeBooleanExpression("(NOT A AND NOT B AND NOT C AND D) OR (NOT A AND NOT B AND C AND NOT D) OR (NOT A AND B AND NOT C AND NOT D) OR (NOT A AND B AND NOT C AND D) OR (NOT A AND B AND C AND NOT D) OR (A AND NOT B AND NOT C AND NOT D) OR (A AND NOT B AND NOT C AND D) OR (A AND NOT B AND C AND NOT D)");
  expect(result.minterms).toEqual([1, 2, 4, 5, 6, 8, 9, 10]);
  expect(result.simplifiedSop.split(" + ")).toHaveLength(4);
  expect(analyzeBooleanExpression(result.simplifiedSop).minterms).toEqual(result.minterms);
});

it("bounds expression length before tokenizing pasted formulas", () => {
  expect(() => analyzeBooleanExpression("A OR ".repeat(250) + "A")).toThrow(/1,000 characters/);
});

it("preserves minterm 31 in a signed 32-bit coverage mask", () => {
  const result = analyzeBooleanExpression("(A AND B AND C AND D AND E) OR (NOT A AND NOT B AND NOT C AND NOT D AND NOT E)");
  expect(analyzeBooleanExpression(result.simplifiedSop).minterms).toEqual([0, 31]);
});
