import { describe, expect, it } from "vitest";
import { primitiveLevel, primitiveScore, PRIMITIVE_WEIGHTS, type PrimitiveScores } from "./primitiveValue";

const scores = (n: number): PrimitiveScores => Object.fromEntries(Object.keys(PRIMITIVE_WEIGHTS).map(key => [key, n])) as PrimitiveScores;
describe("primitive value", () => {
  it("weights dimensions independently", () => {
    expect(primitiveScore(scores(0))).toBe(0);
    expect(primitiveScore(scores(5))).toBe(100);
    expect(primitiveScore({ ...scores(0), computing: 5 })).toBe(25);
    expect(() => primitiveScore({ ...scores(0), effort: 6 })).toThrow();
  });
  it("requires separate core verification for P5", () => {
    expect([0, 15, 30, 50, 70, 100].map(n => primitiveLevel(n))).toEqual(["P0", "P1", "P2", "P3", "P4", "P4"]);
    expect(primitiveLevel(95, true)).toBe("P5");
    expect(() => primitiveLevel(-1)).toThrow();
  });
});
