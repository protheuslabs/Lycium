import { describe, expect, it } from "vitest";
import {
  calculateEmpiricalFormula,
  buildHalfLifePlot,
  searchPhysicalConstants,
  calculateEmpiricalFormulaSteps,
  convertPressure,
  convertTemperature,
  convertVolume,
  solveGasLaw,
  solveGasLawWithUnits,
  solveHalfLife,
  solvePH,
  solvePHProfile,
} from "./chemistryReferenceUtilityModel";

describe("empirical formula calculation", () => {
  it("uses the shared atomic weights and reduces a percentage composition", () => {
    expect(calculateEmpiricalFormula("C, H, O", [40, 6.72, 53.28], "percent")).toBe("CH2O");
    expect(calculateEmpiricalFormula("H, O", [2, 16], "mass")).toBe("H2O");
  });
  it("returns conversion step breakdown with multiplier and whole-number counts", () => {
    const steps = calculateEmpiricalFormulaSteps("Fe, O", [69.94, 30.06], "percent");
    expect(steps.formula).toBe("Fe2O3");
    expect(steps.multiplier).toBe(2);
    expect(steps.rows.map(row => row.wholeCount)).toEqual([2, 3]);
    expect(steps.rows[0]!.moles).toBeCloseTo(69.94 / 55.845, 2);
  });
  it("rejects duplicate symbols, invalid percentages, and ambiguous ratios", () => {
    expect(() => calculateEmpiricalFormula("C,C", [50, 50], "percent")).toThrow("only once");
    expect(() => calculateEmpiricalFormula("C,H", [20, 20], "percent")).toThrow("sum to approximately 100%");
    expect(() => calculateEmpiricalFormula("C,H", [99.9999, 0.0001], "percent")).toThrow("does not fit");
  });
});

describe("ideal gas law", () => {
  it("solves each variable using a consistent kPa·L unit set", () => {
    const known = { pressure: null, volume: 24.6, moles: 1, temperature: 298.15 };
    expect(solveGasLaw("pressure", known)).toBeCloseTo(100.76, 1);
    expect(solveGasLaw("volume", { pressure: 101.325, volume: null, moles: 1, temperature: 273.15 })).toBeCloseTo(22.414, 2);
    expect(solveGasLaw("moles", { pressure: 101.325, volume: 22.414, moles: null, temperature: 273.15 })).toBeCloseTo(1, 2);
    expect(solveGasLaw("temperature", { pressure: 101.325, volume: 22.414, moles: 1, temperature: null })).toBeCloseTo(273.15, 1);
  });
  it("converts pressure, volume, and temperature units cleanly", () => {
    expect(convertPressure(1, "atm", "kPa")).toBeCloseTo(101.325, 4);
    expect(convertVolume(250, "mL", "L")).toBeCloseTo(0.25, 6);
    expect(convertTemperature(0, "C", "K")).toBeCloseTo(273.15, 4);
    expect(convertTemperature(32, "F", "C")).toBeCloseTo(0, 4);
    const solved = solveGasLawWithUnits(
      "temperature",
      { pressure: 1, volume: 22414, moles: 1, temperature: null },
      { pressure: "atm", volume: "mL", temperature: "C" },
    );
    expect(solved.value).toBeCloseTo(0, 1);
    expect(solved.consistentValue).toBeCloseTo(273.15, 1);
  });
  it("requires exactly three positive known values", () => {
    expect(() => solveGasLaw("pressure", { pressure: null, volume: null, moles: 1, temperature: 298 })).toThrow("exactly the three");
    expect(() => solveGasLaw("pressure", { pressure: null, volume: 0, moles: 1, temperature: 298 })).toThrow("greater than zero");
    expect(() => solveGasLawWithUnits("pressure", { pressure: null, volume: 1, moles: 1, temperature: -273.15 }, { pressure: "kPa", volume: "L", temperature: "C" })).toThrow("greater than zero");
  });
});

describe("aqueous pH calculator", () => {
  it("converts among pH, pOH, and ion concentrations at 25 C", () => {
    expect(solvePH("ph", { ph: null, poh: 4, hydrogen: null, hydroxide: null })).toBe(10);
    expect(solvePH("hydrogen", { ph: 3, poh: null, hydrogen: null, hydroxide: null })).toBeCloseTo(1e-3);
    expect(solvePH("hydroxide", { ph: null, poh: 3, hydrogen: null, hydroxide: null })).toBeCloseTo(1e-3);
    expect(solvePH("poh", { ph: null, poh: null, hydrogen: 1e-7, hydroxide: null })).toBeCloseTo(7);
    expect(solvePHProfile("ph", { ph: null, poh: 4, hydrogen: null, hydroxide: null }).classification).toBe("Basic");
    expect(solvePHProfile("ph", { ph: null, poh: 7, hydrogen: null, hydroxide: null }).classification).toBe("Neutral");
    expect(solvePHProfile("poh", { ph: 2, poh: null, hydrogen: null, hydroxide: null }).classification).toBe("Acidic");
  });
  it("rejects nonpositive concentration and ambiguous inputs", () => {
    expect(() => solvePH("ph", { ph: null, poh: null, hydrogen: 0, hydroxide: null })).toThrow("greater than zero");
    expect(() => solvePH("ph", { ph: 7, poh: 7, hydrogen: null, hydroxide: null })).toThrow("exactly one");
  });
});

describe("half-life calculation", () => {
  it("solves decay and inverse relationships", () => {
    expect(solveHalfLife("remaining", { initial: 100, remaining: null, time: 10, halfLife: 5 })).toBeCloseTo(25);
    expect(solveHalfLife("initial", { initial: null, remaining: 25, time: 10, halfLife: 5 })).toBeCloseTo(100);
    expect(solveHalfLife("time", { initial: 100, remaining: 25, time: null, halfLife: 5 })).toBeCloseTo(10);
    expect(solveHalfLife("halfLife", { initial: 100, remaining: 25, time: 10, halfLife: null })).toBeCloseTo(5);
  });
  it("rejects growth and undefined half-life", () => {
    expect(solveHalfLife("remaining", { initial: 10, remaining: null, time: 2, halfLife: 1 })).toBeCloseTo(2.5);
    expect(() => solveHalfLife("halfLife", { initial: 10, remaining: 10, time: 0, halfLife: null })).toThrow("outside the supported");
    expect(() => solveHalfLife("time", { initial: 10, remaining: 11, time: null, halfLife: 1 })).toThrow("cannot exceed");
  });
});

it("plots the actual decay time beyond three half-lives and supports inverse solves", () => {
  const forward = buildHalfLifePlot("remaining", {initial:100,remaining:null,time:30,halfLife:5});
  expect(forward.endHalfLives).toBe(7.5);
  expect(forward.point.xFraction).toBeCloseTo(0.8);
  expect(forward.point.yFraction).toBeCloseTo(1/64);
  expect(forward.point.label).toBe("At 30: 1.5625");
  expect(forward.samples[0]).toBe(100);
  const inverse = buildHalfLifePlot("initial", {initial:null,remaining:25,time:10,halfLife:5});
  expect(inverse.samples[0]).toBe(100);
  expect(inverse.point.yFraction).toBe(.25);
});
it("finds the physical constants by their copied ASCII notation", () => {
  expect(searchPhysicalConstants("Na", "all").map(row => row.symbol)).toEqual(["Nₐ"]);
  expect(searchPhysicalConstants("g0", "mechanical").map(row => row.symbol)).toEqual(["g₀"]);
  expect(searchPhysicalConstants("6.62607015e-34", "all").map(row => row.symbol)).toEqual(["h"]);
  expect(searchPhysicalConstants("g0", "universal")).toEqual([]);
});
