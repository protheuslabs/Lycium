import { describe, expect, it } from "vitest";
import { balanceReaction, gradeReaction, parseReactionDocument, parseReactionText, particleOutcome, percentYield, reactionConservation, REACTION_EXAMPLES, stoichiometricOutcome } from "./reactionModel";

describe("reaction domain", () => {
  it("parses equations, phases, nested formulas, and hydrates", () => {
    const reaction = parseReactionText("CuSO4·5H2O(s) -> CuSO4(s) + 5 H2O(g)");
    expect(reaction.reactants[0]).toMatchObject({ formula: "CuSO4·5H2O", phase: "solid" });
    expect(balanceReaction(reaction)).toEqual({ status: "balanced", coefficients: [1, 1, 5] });
  });

  it("balances combustion with the smallest integer ratio", () => {
    const reaction = parseReactionText("C3H8 + O2 -> CO2 + H2O");
    expect(balanceReaction(reaction)).toEqual({ status: "balanced", coefficients: [1, 5, 3, 4] });
  });

  it("detects impossible and ambiguous systems", () => {
    expect(balanceReaction(parseReactionText("H2 -> H2O"))).toMatchObject({ status: "impossible" });
    expect(balanceReaction(parseReactionText("C + O2 -> CO + CO2"))).toMatchObject({ status: "ambiguous" });
  });

  it("reports atom and charge conservation", () => {
    const ionic = REACTION_EXAMPLES.ionic.document;
    expect(reactionConservation(ionic)).toMatchObject({ balanced: true, reactantCharge: 0, productCharge: 0 });
    const parsed = parseReactionText("H^+ + OH^- -> H2O");
    expect(parsed.reactants.map(item => item.charge)).toEqual([1, -1]);
    expect(reactionConservation(parsed).balanced).toBe(true);
  });

  it("calculates complete particle batches and leftovers", () => {
    expect(particleOutcome(REACTION_EXAMPLES.water.document)).toMatchObject({ batches: 2, remaining: { h2: 1, o2: 0 }, products: { h2o: 4 }, valid: true });
  });

  it("calculates limiting reactants and theoretical products in moles", () => {
    const document = structuredClone(REACTION_EXAMPLES.methane.document);
    document.quantityInputs = [
      { speciesId: "ch4", amount: 2, unit: "mol", role: "initial" },
      { speciesId: "o2", amount: 3, unit: "mol", role: "initial" },
    ];
    const result = stoichiometricOutcome(document);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.extent).toBe(1.5);
      expect(result.limiting).toEqual(["o2"]);
      expect(result.rows.find(row => row.species.id === "co2")?.producedMoles).toBe(1.5);
    }
  });

  it("converts grams to moles and calculates percent yield", () => {
    const document = structuredClone(REACTION_EXAMPLES.decomposition.document);
    document.quantityInputs = [{ speciesId: "caco3", amount: 100.086, unit: "g", role: "initial" }];
    const result = stoichiometricOutcome(document);
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.extent).toBeCloseTo(1, 3);
    expect(percentYield(8, 10)).toBe(80);
  });

  it("rejects malformed serialized documents", () => {
    expect(() => parseReactionDocument({ version: 1, reactants: [{ id: "r", formula: "Nope", coefficient: 1, charge: 0, phase: "gas" }], products: [] })).toThrow();
  });

  it("grades scientific criteria separately", () => {
    const expected = REACTION_EXAMPLES.water.document;
    const actual = structuredClone(expected); actual.reactants[0].coefficient = 1;
    const grade = gradeReaction(actual, expected);
    expect(grade.criteria.reactants).toBe(true);
    expect(grade.criteria.atomConservation).toBe(false);
    expect(grade.score).toBeLessThan(1);
  });
});
