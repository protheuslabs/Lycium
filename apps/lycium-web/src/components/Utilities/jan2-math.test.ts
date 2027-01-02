import { expect, it } from "vitest";
import { parseFraction, fractionDecimal, fractionDecimalIsExact, quadraticPreview } from "./mathUtilityModel";
import { vectorMagnitude, projectVectors, descriptiveStatistics } from "./mathAnalysisUtilityModel";
import { solveKinematicsProfile, stressInputsToSI } from "./EngineeringAdvancedUtilityModel";

it("converts recurring decimals to exact fractions", () => {
  expect(parseFraction("0.(3)")).toEqual({ numerator: 1n, denominator: 3n });
  expect(parseFraction("−1.2(34)")).toEqual({ numerator: -611n, denominator: 495n });
  expect(parseFraction("0.(9)")).toEqual({ numerator: 1n, denominator: 1n });
  expect(() => parseFraction("0.()" )).toThrow();
});
it("distinguishes rounded decimal output from exact equality", () => {
  expect(fractionDecimalIsExact(parseFraction("1/3"))).toBe(false);
  expect(fractionDecimalIsExact(parseFraction("3/8"))).toBe(true);
  expect(fractionDecimalIsExact(parseFraction("0.00000001"))).toBe(true);
  expect(fractionDecimalIsExact(parseFraction("12345678901"))).toBe(false);
  expect(fractionDecimal(parseFraction("1/3"))).toBe("0.3333333333");
});
it("reports overflow rather than a false vector magnitude", () => {
  expect(() => vectorMagnitude([1.7e308, 1.7e308, 0])).toThrow("numeric range");
});
it("scales tiny and very large projected vectors without invalid geometry", () => {
  expect(projectVectors([[.001, 0, 0]])[0]![0]).toBeCloseTo(86);
  expect(projectVectors([[1.7e308, 0, -1.7e308]])[0]![0]).toBeCloseTo(86);
  expect(projectVectors([[0, 0, 0]])).toEqual([[0, 0]]);
  expect(projectVectors([[.001, 0, 0],[.002,0,0]])[0]![0]).toBeCloseTo(43);
});
it("samples parabola around the vertex and includes both real roots or a complex-root minimum", () => {
  const far = quadraticPreview(1, -100, 2499)!;
  expect(far.minX).toBeLessThan(49); expect(far.maxX).toBeGreaterThan(51);
  expect(far.vertexX).toBe(50); expect(far.vertexY).toBe(-1);
  expect(far.points[12]).toBe(-1);
  const complex = quadraticPreview(1,-10,26)!;
  expect(complex.vertexX).toBe(5); expect(complex.points.every(y => y > 0)).toBe(true);
});
it("rejects finite solved values if the associated motion path overflows", () => {
  expect(() => solveKinematicsProfile("velocity", "finalVelocity", {initialVelocity: 1e200, acceleration: 0, time: 1e200, finalVelocity: null, displacement: null})).toThrow("numeric range");
});
it("rejects blank stress inputs and correctly converts laboratory measurements", () => {
  expect(() => stressInputsToSI(["", "1", "1", "0"], "si")).toThrow("every measurement");
  expect(() => stressInputsToSI(["1", "1", "1", "  "], "si")).toThrow("every measurement");
  expect(stressInputsToSI(["1000", "100", "1000", "0.5"], "laboratory")).toEqual([1000, .0001, 1, .0005]);
});
it("returns sample and population measures independently, with undefined sample variance at n=1", () => {
  const stats = descriptiveStatistics([1,2,3]);
  expect(stats.variance).toBeCloseTo(2/3); expect(stats.sampleVariance).toBeCloseTo(1);
  expect(stats.sampleStandardDeviation).toBeCloseTo(1);
  expect(descriptiveStatistics([7]).sampleVariance).toBeNull();
});
