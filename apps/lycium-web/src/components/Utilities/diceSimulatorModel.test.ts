import { describe, expect, it } from "vitest";
import { formatDiceChance, probabilityAtLeast, rollDice, summarizeRolls } from "./diceSimulatorModel";

describe("dice simulator model", () => {
  it("rolls deterministic face values for supplied random samples", () => { expect(rollDice(4, 6, () => 0.5)).toEqual([4, 4, 4, 4]); });
  it("rejects invalid counts, dice and samples", () => {
    expect(() => rollDice(0, 6)).toThrow(/1 and 20/);
    expect(() => rollDice(1, 7)).toThrow(/supported die/);
    expect(() => rollDice(1, 6, () => 1)).toThrow(/Random source/);
  });
  it("summarizes total, mean and face frequencies", () => { expect(summarizeRolls([1, 3, 3])).toEqual({ total: 7, mean: 7 / 3, frequencies: [{ face: 1, count: 1 }, { face: 3, count: 2 }] }); });
  it("calculates target probabilities including modifiers and bounds", () => {
    expect(probabilityAtLeast(2, 6, 7)).toBeCloseTo(21 / 36);
    expect(probabilityAtLeast(2, 6, 8, 1)).toBeCloseTo(21 / 36);
    expect(probabilityAtLeast(1, 20, 21)).toBe(0);
    expect(probabilityAtLeast(1, 20, 1)).toBeCloseTo(1);
    expect(() => probabilityAtLeast(0, 6, 2)).toThrow();
  });
});

it("preserves rare attainable targets and distinguishes certainty from rounded probability", () => {
  expect(probabilityAtLeast(20, 100, 2000)).toBeCloseTo(1e-40, 45);
  expect(probabilityAtLeast(20, 100, 2001)).toBe(0);
  expect(probabilityAtLeast(20, 100, 20)).toBe(1);
  expect(formatDiceChance(probabilityAtLeast(20, 100, 2000))).toBe("<0.01%");
  expect(formatDiceChance(probabilityAtLeast(20, 100, 21))).toBe(">99.99%");
  expect(formatDiceChance(0)).toBe("0.00%");
});
