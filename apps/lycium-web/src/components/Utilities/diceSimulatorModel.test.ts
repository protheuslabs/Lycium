import { describe, expect, it } from "vitest";
import { rollDice, summarizeRolls } from "./diceSimulatorModel";

describe("dice simulator model", () => {
  it("rolls deterministic face values for supplied random samples", () => { expect(rollDice(4, 6, () => 0.5)).toEqual([4, 4, 4, 4]); });
  it("rejects invalid counts, dice and samples", () => {
    expect(() => rollDice(0, 6)).toThrow(/1 and 20/);
    expect(() => rollDice(1, 7)).toThrow(/supported die/);
    expect(() => rollDice(1, 6, () => 1)).toThrow(/Random source/);
  });
  it("summarizes total, mean and face frequencies", () => { expect(summarizeRolls([1, 3, 3])).toEqual({ total: 7, mean: 7 / 3, frequencies: [{ face: 1, count: 1 }, { face: 3, count: 2 }] }); });
});
