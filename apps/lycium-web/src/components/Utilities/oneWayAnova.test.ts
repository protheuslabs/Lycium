import { expect, it } from "vitest";
import { runOneWayAnova } from "./hypothesisTestModel";
it("computes one-way ANOVA and its upper-tail threshold", () => {
  const result = runOneWayAnova([[1, 2, 3], [4, 5, 6], [7, 8, 9]], .05);
  expect(result.statistic).toBeCloseTo(27, 8);
  expect(result.critical).toBeCloseTo(5.14325, 4);
  expect(result.reject).toBe(true);
  expect(() => runOneWayAnova([[1, 1], [2, 2]], .05)).toThrow(/variance/);
});
