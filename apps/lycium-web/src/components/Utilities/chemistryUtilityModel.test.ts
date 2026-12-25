import { describe, expect, it } from "vitest";
import { balanceEquation, calculateMassMolarity, calculateMolarity, molarMass, moleMass, reactionAtomCountComparison, solveDilution } from "./chemistryUtilityModel";

describe("molar mass utility", () => {
  it("calculates common formulas using shared chemistry data", () => {
    expect(molarMass("H2O")).toBeCloseTo(18.015, 2);
    expect(molarMass("Ca(OH)2")).toBeCloseTo(74.092, 2);
  });
  it("rejects malformed chemical formulas", () => {
    expect(() => molarMass("H0O")).toThrow();
    expect(() => molarMass("water")).toThrow();
  });
});

describe("equation balancer utility", () => {
  it("uses the Reaction Studio solver for conservation-valid integer coefficients", () => {
    expect(balanceEquation("H2 + O2 -> H2O")).toEqual([2, 1, 2]);
    expect(balanceEquation("Fe + O2 -> Fe2O3")).toEqual([4, 3, 2]);
  });
  it("returns an explicit error for malformed or unsolvable equations", () => {
    expect(balanceEquation("not an equation")).toHaveProperty("error");
    expect(balanceEquation("H2 -> H2 + O2")).toHaveProperty("error");
  });
  it("shows entered element imbalances alongside conserved balanced counts", () => {
    expect(reactionAtomCountComparison("H2 + O2 -> H2O",[2,1,2])).toEqual([
      {element:"H",enteredReactants:2,enteredProducts:2,balancedReactants:4,balancedProducts:4},
      {element:"O",enteredReactants:2,enteredProducts:1,balancedReactants:2,balancedProducts:2},
    ]);
  });
});

describe("dilution utility", () => {
  it("solves each missing variable in C1V1 = C2V2", () => {
    expect(solveDilution([null, 10, 2, 100])).toBe(20);
    expect(solveDilution([2, null, 1, 10])).toBe(5);
    expect(solveDilution([2, 10, null, 100])).toBe(0.2);
    expect(solveDilution([2, 10, 1, null])).toBe(20);
  });
  it("rejects incomplete, negative, and zero-divisor inputs", () => {
    expect(() => solveDilution([null, null, 1, 1])).toThrow();
    expect(() => solveDilution([-1, 1, 1, null])).toThrow();
    expect(() => solveDilution([2, 1, null, 0])).toThrow();
  });
});

describe("molarity utility", () => {
  it("calculates amount per liter and allows zero solute", () => {
    expect(calculateMolarity(0.5, 1)).toBe(0.5);
    expect(calculateMolarity(0, 2)).toBe(0);
  });
  it("rejects zero or invalid volume and negative amount", () => {
    expect(() => calculateMolarity(1, 0)).toThrow();
    expect(() => calculateMolarity(-1, 1)).toThrow();
  });
  it("derives molarity directly from formula and solute mass", () => {
    expect(calculateMassMolarity("NaCl",29.22,1).molarity).toBeCloseTo(0.5,4);
    expect(()=>calculateMassMolarity("H2O",-1,1)).toThrow("non-negative");
  });
});

describe("mole and mass utility", () => {
  it("converts mass, moles, and particles consistently", () => {
    const water = moleMass("H2O", molarMass("H2O"), "mass");
    expect(water.moles).toBeCloseTo(1, 3);
    expect(water.particles).toBeCloseTo(water.moles * 6.02214076e23, 5);
    expect(moleMass("H2O", 2, "moles").mass).toBeCloseTo(36.03, 2);
    expect(moleMass("H2O", 6.02214076e23, "particles").moles).toBeCloseTo(1, 10);
  });
  it("rejects negative or non-finite quantities", () => {
    expect(() => moleMass("H2O", -1, "mass")).toThrow();
    expect(() => moleMass("H2O", Number.NaN, "moles")).toThrow();
  });
});

it("rejects unrepresentable conversions instead of showing infinite mass or concentration", () => {
  expect(() => moleMass("H2O", 1e300, "moles")).toThrow(/supported numeric range/);
  expect(() => calculateMolarity(1e308, 0.01)).toThrow(/supported numeric range/);
});
it("rejects a zero final solution volume and nonfinite dilution outputs", () => {
  expect(() => solveDilution([1, 0, 1, null])).toThrow(/Final solution volume/);
  expect(() => solveDilution([null, 0.01, 1e308, 10])).toThrow(/supported numeric range/);
});
