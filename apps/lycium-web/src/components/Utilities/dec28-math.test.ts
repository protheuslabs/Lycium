import { expect, test } from "vitest";
import { parseFraction, formatFraction } from "./mathUtilityModel";
import { calculateEmpiricalFormula, solveGasLawWithUnits, solveHalfLife, solvePH } from "./chemistryReferenceUtilityModel";
import { calculateTorque, calculatePipeReynolds, calculateStressStrain, solveKinematicsProfile } from "./EngineeringAdvancedUtilityModel";

test("fraction calculator accepts trailing decimal point", () => {
  expect(formatFraction(parseFraction("-12."))).toBe("−12");
  expect(() => parseFraction(".")).toThrow();
});
test("empirical formula uses canonical chemical symbols and rejects duplicate aliases", () => {
  expect(calculateEmpiricalFormula("h, oxygen", [2, 16], "mass")).toBe("H2O");
  expect(() => calculateEmpiricalFormula("H, hydrogen", [1, 1], "mass")).toThrow("only once");
});
test("gas calculator rejects overflow after converting to requested units", () => {
  expect(() => solveGasLawWithUnits("pressure", {pressure:null,volume:1,moles:1e305,temperature:1}, {pressure:"Pa",volume:"L",temperature:"K"})).toThrow("numeric range");
});
test("pH calculator requires a genuinely unknown selected value", () => {
  expect(() => solvePH("ph", {ph:3,poh:null,hydrogen:null,hydroxide:null})).toThrow("unknown");
});
test("half-life rejects infinite inputs even when they yield finite results", () => {
  expect(() => solveHalfLife("remaining", {initial:100,remaining:null,time:10,halfLife:Infinity})).toThrow("finite");
});
test("kinematics rejects negative elapsed times", () => {
  expect(() => solveKinematicsProfile("velocity","finalVelocity",{initialVelocity:0,finalVelocity:null,acceleration:2,time:-4,displacement:null})).toThrow("nonnegative");
});
test("kinematics preserves small positive root against cancellation", () => {
  const result = solveKinematicsProfile("displacement","time",{initialVelocity:1e12,finalVelocity:null,acceleration:1,time:null,displacement:1});
  expect(result.time).toBeCloseTo(1e-12,20);
  expect(result.positions.at(-1)).toBeCloseTo(1,8);
});
test("torque at 180 degrees is exactly zero", () => {
  expect(calculateTorque(1e8,1,180)).toBe(0);
});
test("stress and strain reject nonfinite modulus", () => {
  expect(() => calculateStressStrain(1e300,1e-20,1,0.01)).toThrow("numeric range");
});
test("Reynolds number rejects overflow rather than labeling infinity turbulent", () => {
  expect(() => calculatePipeReynolds(1e200,1e200,1,1)).toThrow("numeric range");
});
