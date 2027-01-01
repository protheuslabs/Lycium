import { describe, expect, it } from "vitest";
import { calculateResistance, parseResistanceList, decodeResistorBands, resistorColorsForBand, switchSolvedField, solveElectricalPower, solveElectricalPowerWithPrefixes, solveOhmsLaw, solveVoltageDivider } from "./engineeringUtilityModel";

describe("Ohm’s law", () => {
  it("solves each variable from the other two", () => {
    expect(solveOhmsLaw("voltage", { voltage: null, current: 2, resistance: 6 })).toBe(12);
    expect(solveOhmsLaw("current", { voltage: 12, current: null, resistance: 6 })).toBe(2);
    expect(solveOhmsLaw("resistance", { voltage: 12, current: 2, resistance: null })).toBe(6);
  });
  it("requires positive known values and a blank unknown", () => {
    expect(() => solveOhmsLaw("voltage", { voltage: null, current: 0, resistance: 6 })).toThrow("greater than zero");
    expect(() => solveOhmsLaw("voltage", { voltage: 12, current: 2, resistance: 6 })).toThrow("Leave the selected unknown blank");
  });
});

describe("resistor color bands", () => {
  it("decodes four-, five-, and six-band values, tolerance, and TCR", () => {
    expect(decodeResistorBands(["brown", "black", "red", "gold"])).toEqual({ resistanceOhms: 1000, tolerancePercent: 5, temperatureCoefficientPpmPerC: undefined });
    expect(decodeResistorBands(["brown", "black", "black", "red", "brown"])).toEqual({ resistanceOhms: 10000, tolerancePercent: 1, temperatureCoefficientPpmPerC: undefined });
    expect(decodeResistorBands(["brown", "black", "black", "red", "brown", "brown"]).temperatureCoefficientPpmPerC).toBe(100);
  });
  it("rejects invalid band counts and colors by band role", () => {
    expect(() => decodeResistorBands(["brown", "black"])).toThrow("four, five, or six");
    expect(() => decodeResistorBands(["gold", "black", "red", "gold"])).toThrow("Significant-digit");
    expect(() => decodeResistorBands(["brown", "black", "red", "gold", "black"])).toThrow("tolerance");
  });
});

describe("series and parallel resistance", () => {
  it("calculates equivalent resistance", () => {
    expect(calculateResistance([10, 20], "series")).toBe(30);
    expect(calculateResistance([10, 20], "parallel")).toBeCloseTo(20 / 3);
    expect(calculateResistance([100, 100, 100], "parallel")).toBeCloseTo(100 / 3);
  });
  it("rejects empty, nonpositive, or oversized lists", () => {
    expect(() => calculateResistance([], "series")).toThrow("between 1 and 100");
    expect(() => calculateResistance([10, 0], "parallel")).toThrow("positive resistances");
  });
});

describe("ideal unloaded voltage divider", () => {
  it("solves input, output, and resistor values", () => {
    expect(solveVoltageDivider("outputVoltage", { inputVoltage: 12, r1: 1000, r2: 2000, outputVoltage: null })).toBe(8);
    expect(solveVoltageDivider("r1", { inputVoltage: 12, r1: null, r2: 2000, outputVoltage: 8 })).toBe(1000);
    expect(solveVoltageDivider("r2", { inputVoltage: 12, r1: 1000, r2: null, outputVoltage: 6 })).toBe(1000);
    expect(solveVoltageDivider("inputVoltage", { inputVoltage: null, r1: 1000, r2: 2000, outputVoltage: 8 })).toBe(12);
  });
  it("rejects impossible passive-divider inputs", () => {
    expect(() => solveVoltageDivider("r2", { inputVoltage: 5, r1: 100, r2: null, outputVoltage: 5 })).toThrow("less than input");
    expect(() => solveVoltageDivider("outputVoltage", { inputVoltage: 12, r1: 0, r2: 100, outputVoltage: null })).toThrow("greater than zero");
  });
});

describe("electrical power calculator", () => {
  it("derives each quantity from consistent pairs", () => {
    expect(solveElectricalPower("power", { power: null, voltage: 12, current: 2, resistance: null })).toBe(24);
    expect(solveElectricalPower("current", { power: null, voltage: 12, current: null, resistance: 6 })).toBe(2);
    expect(solveElectricalPower("resistance", { power: 24, voltage: null, current: 2, resistance: null })).toBe(6);
    expect(solveElectricalPower("voltage", { power: 24, voltage: null, current: null, resistance: 6 })).toBe(12);
  });
  it("converts selectable SI prefixes across electrical quantities", () => {
    const mW = solveElectricalPowerWithPrefixes(
      "power",
      { power: null, voltage: 5, current: 20, resistance: null },
      { power: "m", voltage: "", current: "m", resistance: "" },
    );
    expect(mW.baseValue).toBeCloseTo(0.1, 6);
    expect(mW.value).toBeCloseTo(100, 6);

    const kOhm = solveElectricalPowerWithPrefixes(
      "resistance",
      { power: 100, voltage: 10, current: null, resistance: null },
      { power: "m", voltage: "", current: "", resistance: "k" },
    );
    expect(kOhm.baseValue).toBeCloseTo(1000, 6);
    expect(kOhm.value).toBeCloseTo(1, 6);
  });

  it("validates minimum inputs and consistency of additional values", () => {
    expect(() => solveElectricalPower("power", { power: null, voltage: 12, current: null, resistance: null })).toThrow("at least two");
    expect(() => solveElectricalPower("power", { power: null, voltage: 12, current: 2, resistance: 7 })).toThrow("inconsistent");
  });
});

it("accepts a pasted resistance column and rejects missing list cells", () => {
  expect(calculateResistance(parseResistanceList("10\n20;30"), "series")).toBe(60);
  expect(() => calculateResistance(parseResistanceList("10,,20"), "series")).toThrow();
});
it("avoids overflowing the divider intermediate sum and rejects nonfinite input voltage", () => {
  expect(solveVoltageDivider("outputVoltage",{inputVoltage:12,r1:1e308,r2:1e308,outputVoltage:null})).toBe(6);
  expect(() => solveVoltageDivider("inputVoltage",{inputVoltage:null,r1:1e308,r2:1,outputVoltage:10})).toThrow(/supported numeric range/);
});
it("rejects inconsistent micro-scale circuit quantities", () => {
  expect(() => solveElectricalPower("resistance",{resistance:null,voltage:0.001,current:0.000001,power:0.000000009})).toThrow(/inconsistent/);
  expect(solveElectricalPower("resistance",{resistance:null,voltage:0.001,current:0.000001,power:0.000000001})).toBeCloseTo(1000);
});

it("reuses a verified circuit result in a newly known field without overriding the next unknown", () => {
  const ohm = switchSolvedField<"voltage" | "current" | "resistance">({voltage:"",current:"2",resistance:"6"}, "voltage", "current", 12);
  expect(ohm).toEqual({voltage:"12",current:"",resistance:"6"});
  expect(solveOhmsLaw("current", {voltage:Number(ohm.voltage),current:null,resistance:Number(ohm.resistance)})).toBe(2);
  const divider = switchSolvedField<"inputVoltage" | "r1" | "r2" | "outputVoltage">({inputVoltage:"12",r1:"1000",r2:"2000",outputVoltage:""}, "outputVoltage", "r2", 8);
  expect(divider).toEqual({inputVoltage:"12",r1:"1000",r2:"",outputVoltage:"8"});
  expect(solveVoltageDivider("r2", {inputVoltage:Number(divider.inputVoltage),r1:Number(divider.r1),r2:null,outputVoltage:Number(divider.outputVoltage)})).toBe(2000);
  expect(switchSolvedField<"voltage" | "current" | "resistance">({voltage:"",current:"",resistance:"6"}, "voltage", "resistance", null).voltage).toBe("");
});
it("only offers resistor color options accepted by the band role", () => {
  expect(resistorColorsForBand(4,0)).not.toContain("gold");
  expect(resistorColorsForBand(4,2)).toContain("gold");
  expect(resistorColorsForBand(4,3)).not.toContain("black");
  expect(resistorColorsForBand(6,5)).not.toContain("silver");
  expect(resistorColorsForBand(6,5)).toContain("brown");
});
