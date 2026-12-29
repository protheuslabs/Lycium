import { expect, it } from "vitest";
import { sortingSteps } from "./algorithmVisualizerModel";
it("preserves the same values in every intermediate frame of all three algorithms", () => {
  for (const algorithm of ["bubble","selection","insertion"] as const) {
    const steps = sortingSteps([4,2,3,2,1],algorithm);
    for (const step of steps) expect([...step.values].sort((a,b)=>a-b)).toEqual([1,2,2,3,4]);
    expect(steps.at(-1)?.values).toEqual([1,2,2,3,4]);
    expect(steps.map(s=>s.comparisons)).toEqual(steps.map(s=>s.comparisons).sort((a,b)=>a-b));
  }
});
it("counts comparisons that terminate an insertion scan and retains replayable initial state", () => {
  const steps = sortingSteps([1,2,3,4],"insertion");
  expect(steps[0]).toEqual({values:[1,2,3,4],active:[],comparisons:0});
  expect(steps.at(-1)?.comparisons).toBe(3);
});
