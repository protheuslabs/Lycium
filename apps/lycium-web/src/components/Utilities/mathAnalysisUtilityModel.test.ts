import { describe, expect, it } from "vitest";
import { buildDistributionChart, calculateDistribution, descriptiveStatistics, dotProduct, matrixAdd, matrixDeterminant, matrixInverse, matrixMultiply, matrixTranspose, normalizeVector, parseNumberList, parseNumericMatrix, solveLinearSystem, vectorAngleDegrees, vectorMagnitude, crossProduct } from "./mathAnalysisUtilityModel";

describe("simultaneous equation solver", () => {
  it("solves a unique system and distinguishes dependent and inconsistent rows", () => {
    expect(solveLinearSystem([[1, 1, 3], [2, -1, 0]])).toEqual({ kind: "unique", solution: [1, 2] });
    expect(solveLinearSystem([[1, 2, 3], [2, 4, 6]]).kind).toBe("infinite");
    expect(solveLinearSystem([[1, 2, 3], [2, 4, 7]]).kind).toBe("none");
  });
  it("rejects malformed or non-finite systems", () => {
    expect(() => solveLinearSystem([[1, 2], [1, 2]])).toThrow();
    expect(() => solveLinearSystem([[1, Number.NaN]])).toThrow();
  });
});

describe("matrix calculator", () => {
  it("parses matrices and performs arithmetic, transpose, determinant, and inverse", () => {
    const a = parseNumericMatrix("1,2;3,4"), b = [[5, 6], [7, 8]];
    expect(matrixAdd(a, b)).toEqual([[6, 8], [10, 12]]);
    expect(matrixAdd(a, b, true)).toEqual([[-4, -4], [-4, -4]]);
    expect(matrixMultiply(a, b)).toEqual([[19, 22], [43, 50]]);
    expect(matrixTranspose(a)).toEqual([[1, 3], [2, 4]]);
    expect(matrixDeterminant(a)).toBe(-2);
    expect(matrixInverse(a)[0]![0]).toBeCloseTo(-2);
    expect(matrixInverse(a)[1]![1]).toBeCloseTo(-0.5);
  });
  it("rejects incompatible dimensions and singular inverses", () => {
    expect(() => matrixAdd([[1]], [[1, 2]])).toThrow();
    expect(() => matrixMultiply([[1, 2]], [[1, 2]])).toThrow();
    expect(() => matrixInverse([[1, 2], [2, 4]])).toThrow();
    expect(() => parseNumericMatrix("1,2;3")).toThrow();
  });
});

describe("vector calculator", () => {
  it("calculates magnitude, normalization, dot and cross products, and angle", () => {
    expect(vectorMagnitude([3, 4, 0])).toBe(5);
    expect(normalizeVector([0, 3, 0])).toEqual([0, 1, 0]);
    expect(dotProduct([1, 2, 3], [4, -5, 6])).toBe(12);
    expect(crossProduct([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(vectorAngleDegrees([1, 0, 0], [0, 1, 0])).toBe(90);
  });
  it("rejects undefined operations on the zero vector", () => {
    expect(() => normalizeVector([0, 0, 0])).toThrow();
    expect(() => vectorAngleDegrees([0, 0, 0], [1, 0, 0])).toThrow();
  });
});

describe("descriptive statistics", () => {
  it("reports population statistics and median-of-halves quartiles", () => {
    expect(descriptiveStatistics([2, 4, 4, 4, 5, 5, 7, 9])).toMatchObject({ count: 8, mean: 5, median: 4.5, modes: [4], variance: 4, standardDeviation: 2, minimum: 2, q1: 4, q3: 6, maximum: 9 });
    expect(descriptiveStatistics([-2, 0, 2])).toMatchObject({ mean: 0, variance: 8 / 3, q1: -2, q3: 2 });
  });
  it("handles no mode and validates list input", () => {
    expect(descriptiveStatistics([1, 2, 3]).modes).toEqual([]);
    expect(parseNumberList("1, 2; 3")).toEqual([1, 2, 3]);
    expect(() => parseNumberList("1, nope")).toThrow();
  });
});

describe("probability distributions", () => {
  it("calculates normal density and CDF", () => {
    const result = calculateDistribution("normal", { mean: 0, sd: 1, x: 0 });
    expect(result.mainValue).toBeCloseTo(0.398942, 5);
    expect(result.secondaryValue).toBeCloseTo(0.5, 6);
  });
  it("calculates binomial and Poisson mass and cumulative probability", () => {
    expect(calculateDistribution("binomial", { n: 4, p: 0.5, k: 2 })).toMatchObject({ mainValue: 0.375, secondaryValue: 0.6875, mean: 2, variance: 1 });
    expect(calculateDistribution("poisson", { rate: 3, k: 2 }).mainValue).toBeCloseTo(0.2240418, 6);
    expect(calculateDistribution("poisson", { rate: 3, k: 2 }).secondaryValue).toBeCloseTo(0.423190, 5);
  });
  it("calculates exponential and uniform density and CDF with boundaries", () => {
    expect(calculateDistribution("exponential", { rate: 2, x: 0.5 })).toMatchObject({ mainValue: 2 * Math.exp(-1), secondaryValue: 1 - Math.exp(-1) });
    expect(calculateDistribution("uniform", { minimum: 0, maximum: 10, x: 2 })).toMatchObject({ mainValue: 0.1, secondaryValue: 0.2, mean: 5, variance: 100 / 12 });
    expect(calculateDistribution("uniform", { minimum: 0, maximum: 1, x: 2 }).secondaryValue).toBe(1);
  });
  it("rejects invalid distribution parameters", () => {
    expect(() => calculateDistribution("normal", { mean: 0, sd: 0, x: 1 })).toThrow();
    expect(() => calculateDistribution("binomial", { n: 3, p: 1.2, k: 2 })).toThrow();
    expect(() => calculateDistribution("exponential", { rate: 1, x: -1 })).toThrow();
    expect(() => calculateDistribution("uniform", { minimum: 2, maximum: 2, x: 2 })).toThrow();
  });
  it("builds continuous and discrete chart series with shaded regions", () => {
    const normal = buildDistributionChart("normal", { mean: 0, sd: 1, x: 0 });
    expect(normal.discrete).toBe(false);
    expect(normal.points.some(pt => pt.shaded)).toBe(true);
    expect(normal.points.some(pt => !pt.shaded)).toBe(true);

    const binomial = buildDistributionChart("binomial", { n: 6, p: 0.5, k: 3 });
    expect(binomial.discrete).toBe(true);
    expect(binomial.points.filter(pt => pt.shaded).map(pt => pt.x)).toEqual([0, 1, 2, 3]);
    expect(binomial.points.find(pt => pt.highlight)?.x).toBe(3);
  });
});

it("sums large binomial and Poisson distributions without underflowing the initial mass", () => {
  const binomial = calculateDistribution("binomial", { n: 10000, p: 0.5, k: 5000 });
  expect(binomial.secondaryValue).toBeCloseTo((1 + binomial.mainValue) / 2, 9);
  expect(calculateDistribution("binomial", { n: 10000, p: 1, k: 9999 }).secondaryValue).toBe(0);
  expect(calculateDistribution("binomial", { n: 10000, p: 1, k: 10000 }).secondaryValue).toBe(1);
  expect(calculateDistribution("poisson", { rate: 700, k: 10000 }).secondaryValue).toBeCloseTo(1, 10);
  expect(calculateDistribution("poisson", { rate: 0, k: 5 }).secondaryValue).toBe(1);
});

it("keeps discrete graph points consistent with large-count probability outputs", () => {
  const input = { n: 10000, p: 0.5, k: 10000 };
  const graph = buildDistributionChart("binomial", input);
  expect(graph.points.find(point => point.x === 5000)?.y).toBeCloseTo(calculateDistribution("binomial", {...input,k:5000}).mainValue, 10);
  expect(graph.points.at(-1)?.y).toBe(0);
  const poisson = buildDistributionChart("poisson", {rate: 700, k: 10000});
  expect(poisson.points.find(point => point.x === 700)?.y).toBeCloseTo(calculateDistribution("poisson", {rate:700,k:700}).mainValue, 10);
});

it("normalizes even very large and subnormal nonzero vectors", () => {
  for (const value of [Number.MIN_VALUE, 1e308]) {
    const unit = normalizeVector([value,value,0]);
    expect(Math.hypot(...unit)).toBeCloseTo(1, 14);
    expect(unit[0]).toBeCloseTo(Math.SQRT1_2, 14);
  }
});
it("resolves near-parallel vectors without acos rounding to zero", () => {
  expect(vectorAngleDegrees([1,0,0],[1,1e-9,0])).toBeCloseTo(Math.atan(1e-9)*180/Math.PI, 14);
  expect(vectorAngleDegrees([1,0,0],[1,1e-9,0])).toBeGreaterThan(0);
});
