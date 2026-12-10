import { describe, expect, it } from "vitest";
import { calculatePipeReynolds, calculateStressStrain, calculateTorque, convertIntegerBase, solveKinematics, solveKinematicsProfile } from "./EngineeringAdvancedUtilityModel";

describe("constant-acceleration kinematics", () => {
  it("solves velocity equation variables", () => {
    expect(solveKinematics("velocity", "finalVelocity", { initialVelocity: 3, finalVelocity: null, acceleration: 2, time: 4, displacement: null })).toBe(11);
    expect(solveKinematics("velocity", "time", { initialVelocity: 3, finalVelocity: 11, acceleration: 2, time: null, displacement: null })).toBe(4);
  });
  it("solves displacement and selects the earliest nonnegative time", () => {
    expect(solveKinematics("displacement", "displacement", { initialVelocity: 0, finalVelocity: null, acceleration: 2, time: 3, displacement: null })).toBe(9);
    expect(solveKinematics("displacement", "time", { initialVelocity: 0, finalVelocity: null, acceleration: 2, time: null, displacement: 9 })).toBe(3);
  });
  it("builds synchronized position and velocity trajectories over time", () => {
    const profile = solveKinematicsProfile("velocity", "finalVelocity", { initialVelocity: 0, finalVelocity: null, acceleration: 2, time: 4, displacement: null });
    expect(profile.finalVelocity).toBe(8);
    expect(profile.displacement).toBe(16);
    expect(profile.times).toHaveLength(25);
    expect(profile.positions.at(-1)).toBeCloseTo(16);
    expect(profile.velocities.at(-1)).toBeCloseTo(8);
  });

  it("rejects missing values and non-real motion solutions", () => {
    expect(() => solveKinematics("velocity", "finalVelocity", { initialVelocity: 0, finalVelocity: null, acceleration: 1, time: null, displacement: null })).toThrow("other values");
    expect(() => solveKinematics("displacement", "time", { initialVelocity: 1, finalVelocity: null, acceleration: 0, time: null, displacement: -2 })).toThrow("nonnegative time");
  });
});

describe("torque", () => {
  it("uses the included angle", () => {
    expect(calculateTorque(10, .5, 90)).toBeCloseTo(5);
    expect(calculateTorque(10, .5, 0)).toBeCloseTo(0);
  });
  it("validates angle and magnitudes", () => {
    expect(() => calculateTorque(-1, 1, 90)).toThrow("nonnegative force");
    expect(() => calculateTorque(1, 1, 181)).toThrow("180°");
  });
});

describe("stress and strain", () => {
  it("computes engineering stress, strain, and elastic modulus", () => {
    expect(calculateStressStrain(1000, .0001, 1, .0005)).toEqual({ stressPa: 10_000_000, strain: .0005, youngsModulusPa: 20_000_000_000 });
  });
  it("reports undefined modulus at zero strain and rejects invalid specimen dimensions", () => {
    expect(calculateStressStrain(100, .01, 1, 0).youngsModulusPa).toBeNull();
    expect(() => calculateStressStrain(100, 0, 1, .1)).toThrow("positive area");
  });
});

describe("pipe Reynolds number", () => {
  it("computes Re and gives conventional internal-flow labels", () => {
    expect(calculatePipeReynolds(1000, 1, .01, .001)).toEqual({ reynoldsNumber: 10_000, regime: "Turbulent" });
    expect(calculatePipeReynolds(1000, .1, .01, .001).regime).toBe("Laminar");
    expect(calculatePipeReynolds(1000, .3, .01, .001).regime).toBe("Transitional");
  });
  it("rejects invalid material properties", () => {
    expect(() => calculatePipeReynolds(1000, 1, 0, .001)).toThrow("must be positive");
  });
});

describe("integer base conversion", () => {
  it("converts across bases, supports signs and large exact values", () => {
    expect(convertIntegerBase("255", 10, 16)).toBe("FF");
    expect(convertIntegerBase("-11111111", 2, 10)).toBe("-255");
    expect(convertIntegerBase("0xFFFFFFFFFFFFFFFF", 16, 2)).toHaveLength(64);
    expect(convertIntegerBase("-FF", 16, 8)).toBe("-377");
  });

  it("accepts matching optional prefixes without reinterpreting hexadecimal digits", () => {
    expect(convertIntegerBase("-0B1010", 2, 10)).toBe("-10");
    expect(convertIntegerBase("+0o377", 8, 16)).toBe("FF");
    expect(convertIntegerBase("0b10", 16, 10)).toBe("2832");
    expect(convertIntegerBase("0b0", 2, 16)).toBe("0");
    expect(() => convertIntegerBase("0b", 2, 10)).toThrow(/whole number/);
    expect(() => convertIntegerBase("0o8", 8, 10)).toThrow(/not valid in base 8/);
    expect(() => convertIntegerBase("0b101", 10, 16)).toThrow();
    expect(() => convertIntegerBase("0o77", 2, 10)).toThrow();
    expect(() => convertIntegerBase("0b" + "1".repeat(4095), 2, 16)).toThrow(/4096/);
  });
  it("rejects digits outside the selected radix", () => {
    expect(() => convertIntegerBase("102", 2, 10)).toThrow("not valid in base 2");
    expect(() => convertIntegerBase("0xFF", 10, 2)).toThrow("only valid for hexadecimal");
  });
});
