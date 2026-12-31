import { describe, expect, it } from "vitest";
import { convertUnits, evaluateScientificExpression, normalizeRecentUnitPairs, UNIT_CATEGORIES } from "./utilityModel";
import { DEFAULT_QUICK_TOOLS_PREFERENCES, movePinnedQuickTool, normalizeQuickToolsPreferences, orderQuickTools, recordQuickToolUse } from "./quickToolsPreferences";
import { getContextualUtilityIds, getUtility, UTILITY_REGISTRY } from "./utilityRegistry";
import { getToolClassification, TOOL_REGISTRY } from "../Tools/toolRegistry";

describe("scientific calculator", () => {
  it("evaluates scientific expressions in the selected angle mode", () => {
    expect(evaluateScientificExpression("sin(30)", "deg")).toBeCloseTo(0.5);
    expect(evaluateScientificExpression("sin(π / 2)", "rad")).toBeCloseTo(1);
    expect(evaluateScientificExpression("sqrt(9 + sqrt(16))", "deg")).toBeCloseTo(Math.sqrt(13));
    expect(evaluateScientificExpression("log(1000) + ln(e)")).toBeCloseTo(4);
    expect(evaluateScientificExpression("2^3 × 4")).toBe(32);
    expect(evaluateScientificExpression("2^10")).toBe(1024);
    expect(evaluateScientificExpression("2^(10)")).toBe(1024);
    expect(evaluateScientificExpression("2^-1")).toBe(0.5);
    expect(evaluateScientificExpression("50%")).toBe(0.5);
    expect(evaluateScientificExpression("asin(0.5)", "deg")).toBeCloseTo(30);
    expect(evaluateScientificExpression("abs(-3)")).toBe(3);
    expect(evaluateScientificExpression("sin(50)", "grad")).toBeCloseTo(Math.sin(Math.PI / 4));
    expect(evaluateScientificExpression("sin(20+30)", "grad")).toBeCloseTo(Math.sin(Math.PI / 4));
    expect(evaluateScientificExpression("5!")).toBe(120);
    expect(evaluateScientificExpression("(2+3)!")).toBe(120);
    expect(evaluateScientificExpression("2^10")).toBe(1024);
  });

  it("rejects empty, malformed, non-real, and non-finite expressions", () => {
    for (const expression of ["", "2 +", "sqrt(-1)", "1 / 0", "x + 2", "1".repeat(241)]) {
      expect(() => evaluateScientificExpression(expression)).toThrow();
    }
    expect(() => evaluateScientificExpression("")).toThrow("Enter an expression.");
  });
});

describe("unit conversion", () => {
  it("restores supported pairs without keeping obsolete or mismatched units", () => {
    const valid = { category: "temperature", from: "°F", to: "°C" };
    expect(normalizeRecentUnitPairs([
      null, { category: "length", from: "retired-unit", to: "m" },
      { category: "mass", from: "kg", to: "km" },
      { category: "retired", from: "m", to: "km" },
      { category: "length", from: "m", to: "m" }, valid,
    ])).toEqual([valid]);
    expect(normalizeRecentUnitPairs({ bad: true })).toEqual([]);
    expect(normalizeRecentUnitPairs(Array.from({ length: 10 }, () => valid))).toHaveLength(6);
  });

  it("converts representative scientific and everyday units", () => {
    expect(convertUnits(1, "length", "km", "m")).toBe(1000);
    expect(convertUnits(250, "mass", "g", "kg")).toBeCloseTo(0.25);
    expect(convertUnits(1, "volume", "L", "mL")).toBe(1000);
    expect(convertUnits(1, "pressure", "atm", "kPa")).toBeCloseTo(101.325);
    expect(convertUnits(1, "energy", "kWh", "J")).toBe(3_600_000);
  });

  it("handles temperature offsets and validates input", () => {
    expect(convertUnits(0, "temperature", "°C", "°F")).toBeCloseTo(32);
    expect(convertUnits(32, "temperature", "°F", "K")).toBeCloseTo(273.15);
    expect(() => convertUnits(Number.NaN, "length", "m", "km")).toThrow();
    expect(() => convertUnits(1, "length", "m", "kg")).toThrow();
    expect(UNIT_CATEGORIES).toHaveLength(9);
  });
});

describe("Quick Tools preferences and tool classification", () => {
  const ids = UTILITY_REGISTRY.map(item => item.id);

  it("normalizes stored settings and ignores obsolete IDs", () => {
    expect(normalizeQuickToolsPreferences({ displayMode: "recent", pinnedIds: ["element-lookup", "gone", "element-lookup"], recentIds: ["unit-converter"], usageCounts: { "scientific-calculator": 2, gone: 90 } }, ids)).toEqual({
      version: 1,
      displayMode: "recent",
      pinnedIds: ["element-lookup"],
      recentIds: ["unit-converter"],
      usageCounts: { "scientific-calculator": 2 },
    });
  });

  it("tracks recency and ranks frequent and context-recommended utilities", () => {
    const used = recordQuickToolUse(DEFAULT_QUICK_TOOLS_PREFERENCES, "unit-converter", ids);
    const next = recordQuickToolUse(used, "unit-converter", ids);
    expect(next.recentIds[0]).toBe("unit-converter");
    expect(next.usageCounts["unit-converter"]).toBe(2);
    expect(orderQuickTools(ids, { ...next, displayMode: "recent" })).toEqual(["unit-converter"]);
    expect(orderQuickTools(ids, { ...next, displayMode: "frequent" })[0]).toBe("unit-converter");
    expect(orderQuickTools(ids, { ...next, displayMode: "hybrid" }, ["element-lookup"])).toEqual(["element-lookup", "unit-converter"]);
  });

  it("keeps a user-controlled pin order", () => {
    const pinned = { ...DEFAULT_QUICK_TOOLS_PREFERENCES, pinnedIds: ["scientific-calculator", "unit-converter", "element-lookup"] };
    expect(movePinnedQuickTool(pinned, "element-lookup", -1, ids).pinnedIds).toEqual(["scientific-calculator", "element-lookup", "unit-converter"]);
    expect(movePinnedQuickTool(pinned, "scientific-calculator", -1, ids).pinnedIds).toEqual(pinned.pinnedIds);
  });

  it("registers every utility once with a unique standalone route and directory classification", () => {
    const ids = UTILITY_REGISTRY.map(item => item.id);
    const routes = UTILITY_REGISTRY.map(item => item.route);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(routes).size).toBe(routes.length);
    expect(UTILITY_REGISTRY.length).toBeGreaterThan(3);
    for (const utility of UTILITY_REGISTRY) {
      expect(utility.route).toMatch(/^\/utilities\/[a-z0-9-]+$/);
      expect(TOOL_REGISTRY.filter(item => item.id === utility.id)).toHaveLength(1);
      expect(getToolClassification(utility.id)).toBe("utility");
    }
    expect(TOOL_REGISTRY.length).toBeGreaterThan(UTILITY_REGISTRY.length);
    expect(getUtility("element-lookup")?.route).toBe("/utilities/element-lookup");
    expect(getUtility("speech-reader")?.route).toBe("/utilities/speech-reader");
    expect(getUtility("speech-reader")?.name).toBe("Speech Reader");
    expect(TOOL_REGISTRY.find(item => item.id === "text-to-speech-reader")?.route).toBe("/tools/speech");
    expect(TOOL_REGISTRY.find(item => item.id === "text-to-speech-reader")?.name).toBe("Speech Studio");
    expect(getContextualUtilityIds(["molecule"])).toEqual(expect.arrayContaining(["scientific-calculator", "unit-converter", "element-lookup"]));
    expect(getContextualUtilityIds(["orvane"])).toEqual(expect.arrayContaining(["scientific-calculator", "unit-converter"]));
    expect(getContextualUtilityIds(["molecule"]).every(id => ids.includes(id))).toBe(true);
    expect(getUtility("unknown")).toBeUndefined();
    expect(getToolClassification("element-lookup")).toBe("utility");
    expect(getToolClassification("molecule")).toBe("studio");
    expect(getToolClassification("unknown")).toBeNull();
    expect(TOOL_REGISTRY.every(item => ["compact", "standard", "expanded"].includes(item.tileSize))).toBe(true);
    expect(TOOL_REGISTRY.find(item => item.id === "orvane")?.tileSize).toBe("expanded");
    expect(TOOL_REGISTRY.find(item => item.id === "molecule")?.tileSize).toBe("expanded");
    expect(TOOL_REGISTRY.find(item => item.id === "reaction")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "atom")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "particle")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "periodic-table")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "notebook")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "task-manager")?.tileSize).toBe("standard");
    expect(TOOL_REGISTRY.find(item => item.id === "fraction-calculator")?.tileSize).toBe("compact");
  });
});
