import { describe, expect, it } from "vitest";
import { weightedScenarioOutcome } from "./scenarioPlannerModel";

describe("scenario weighting", () => {
  it("normalizes weights and supports negative outcomes", () => {
    expect(weightedScenarioOutcome([{ probability: 20, outcome: -100 }, { probability: 60, outcome: 100 }])).toEqual({ total: 80, expected: 50 });
  });
  it("rejects zero weight and invalid inputs", () => {
    expect(weightedScenarioOutcome([{ probability: 0, outcome: 10 }])).toBeNull();
    expect(weightedScenarioOutcome([{ probability: -1, outcome: 10 }])).toBeNull();
    expect(weightedScenarioOutcome([{ probability: 101, outcome: 10 }])).toBeNull();
  });
});
