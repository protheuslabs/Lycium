import { describe, expect, it } from "vitest";
import { scoreDecisionOptions } from "./decisionMatrixModel";

describe("decisionMatrixModel", () => {
  it("computes weighted scores and ranks options descending", () => {
    const criteria = [
      { id: "c1", name: "Cost", weight: 8 },
      { id: "c2", name: "Speed", weight: 4 },
    ];
    const options = [
      { id: "o1", name: "Option A", scores: { c1: 6, c2: 9 } },
      { id: "o2", name: "Option B", scores: { c1: 9, c2: 5 } },
    ];
    const ranked = scoreDecisionOptions(criteria, options);
    expect(ranked[0]?.option.name).toBe("Option B");
    expect(ranked[0]?.weightedScore).toBe(92);
    expect(ranked[1]?.weightedScore).toBe(84);
  });
  it("bounds the ratings and weights used in the reported totals", () => {
    const criteria = [{ id: "c1", name: "Cost", weight: 100 }, { id: "c2", name: "Speed", weight: Infinity }];
    const options = [{ id: "o1", name: "A", scores: { c1: 80, c2: -5 } }];
    expect(scoreDecisionOptions(criteria, options)[0]).toMatchObject({ weightedScore: 100, maxPossible: 110, percent: 91 });
  });
});
