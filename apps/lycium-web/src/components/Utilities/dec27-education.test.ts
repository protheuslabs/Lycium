import { expect, it } from "vitest";
import { parseMolarMassFormula, balanceEquation, formatBalancedEquation } from "./chemistryUtilityModel";
import { generateDataset } from "./DataUtilityModel";
import { runHypothesisTest } from "./hypothesisTestModel";
import { analyzeBooleanExpression, evaluateBoolAst } from "./booleanAlgebraModel";

it("accepts formatted subscripts and rejects overflowing compositions", () => {
  expect(parseMolarMassFormula("Ca(OH)₂").molarMass).toBeCloseTo(parseMolarMassFormula("Ca(OH)2").molarMass, 6);
  expect(() => parseMolarMassFormula("(H9007199254740991)2")).toThrow();
});
it("preserves ionic charge and phases in an editable balanced equation", () => {
  const input = "Ag^+(aq) + Cl^-(aq) -> AgCl(s)";
  const coefficients = balanceEquation(input);
  expect(coefficients).toEqual([1, 1, 1]);
  if (!Array.isArray(coefficients)) throw Error("balance failed");
  expect(formatBalancedEquation(input, coefficients, false)).toBe(input);
  expect(formatBalancedEquation(input, coefficients, true)).toBe("Ag^+(aq) + Cl^-(aq) → AgCl(s)");
  expect(balanceEquation(formatBalancedEquation(input, coefficients, false))).toEqual(coefficients);
});
it("rejects impossible small-sample correlation requests and preserves reproducibility", () => {
  expect(() => generateDataset("seed", 1, "normal", 0.75)).toThrow("at least three");
  expect(() => generateDataset("seed", 2, "normal", 0.75)).toThrow("at least three");
  expect(generateDataset("seed", 2, "normal", 1)).toHaveLength(2);
  expect(generateDataset("seed", 20, "normal", 0.5)).toEqual(generateDataset("seed", 20, "normal", 0.5));
});
it("rejects missing and fractional sample sizes while accepting zero as a mean", () => {
  const input = { kind: "one-sample-t", tail: "two-sided", alpha: .05, sampleMean: 0, nullMean: 0, sampleSd: 1, sampleSize: 8 } as const;
  expect(runHypothesisTest(input).statistic).toBe(0);
  expect(() => runHypothesisTest({...input, sampleMean: NaN})).toThrow();
  expect(() => runHypothesisTest({...input, sampleSize: 8.5})).toThrow("whole number");
});
it("rejects invalid goodness-of-fit count totals and accepts equal totals", () => {
  const input = {kind:"chi-square-gof",tail:"greater",alpha:.05,observedCounts:[10,20],expectedCounts:[15,15]} as const;
  expect(runHypothesisTest({...input,observedCounts:[10,20],expectedCounts:[15,15]}).statistic).toBeCloseTo(10/3);
  expect(() => runHypothesisTest({...input,observedCounts:[10,20],expectedCounts:[15,20]})).toThrow("same positive total");
  expect(() => runHypothesisTest({...input,observedCounts:[10.2,19.8],expectedCounts:[15,15]})).toThrow("whole numbers");
});
it("handles postfix complement on a group, a term and repeated complement", () => {
  const env = { A: true, B: false };
  expect(evaluateBoolAst(analyzeBooleanExpression("(A+B)'").ast, env)).toBe(false);
  expect(evaluateBoolAst(analyzeBooleanExpression("AB'").ast, env)).toBe(true);
  expect(evaluateBoolAst(analyzeBooleanExpression("A''").ast, env)).toBe(true);
});
it("binds implication chains right-to-left", () => {
  expect(evaluateBoolAst(analyzeBooleanExpression("A -> B -> C").ast, { A:false, B:true, C:false })).toBe(true);
  expect(evaluateBoolAst(analyzeBooleanExpression("(A -> B) -> C").ast, { A:false, B:true, C:false })).toBe(false);
});
