import { describe, expect, it } from "vitest";
import { balanceReaction, createReactionPlaybackPlan, gradeReaction, parseReactionDocument, parseReactionText, particleOutcome, percentYield, reactionConservation, REACTION_EXAMPLES, stoichiometricOutcome, validateReactionAtomPairs } from "./reactionModel";

describe("reaction domain", () => {
  it("plans mapped water playback only for a balanced equation with batches and bounds copies", () => {
    const waterPlan=createReactionPlaybackPlan(REACTION_EXAMPLES.water.document);
    expect(waterPlan).toMatchObject({valid:true,batches:2,remaining:{h2:1,o2:0},products:{h2o:4},representation:"mapped-water"});
    expect(waterPlan.atomPairs).toHaveLength(12);
    expect(new Set(waterPlan.atomPairs?.map(pair=>pair.to)).size).toBe(12);
    expect(waterPlan.atomPairs?.filter(pair=>pair.element==="O")).toHaveLength(4);
    const renamed=structuredClone(REACTION_EXAMPLES.water.document);
    renamed.reactants[0]!.id="hydrogen:feed"; renamed.reactants[1]!.id="oxygen-feed"; renamed.products[0]!.id="water-product";
    renamed.particleQuantities={"hydrogen:feed":5,"oxygen-feed":2};
    const renamedPlan=createReactionPlaybackPlan(renamed);
    expect(renamedPlan.representation).toBe("mapped-water");
    expect(renamedPlan.atomPairs?.[0]?.from).toMatch(/^hydrogen%3Afeed:/);
    expect(renamedPlan.atomPairs?.[0]?.to).toMatch(/^water-product:/);
    const zero=structuredClone(REACTION_EXAMPLES.water.document); zero.particleQuantities={h2:1,o2:0};
    expect(createReactionPlaybackPlan(zero)).toMatchObject({valid:false,representation:"counts-only"});
    const large=structuredClone(REACTION_EXAMPLES.water.document); large.particleQuantities={h2:500,o2:250};
    expect(createReactionPlaybackPlan(large)).toMatchObject({representation:"counts-only"});
    expect(createReactionPlaybackPlan(REACTION_EXAMPLES.methane.document)).toMatchObject({valid:true,representation:"group-schematic"});
  });
  it("rejects partial, duplicate, and cross-element atom maps", () => {
    const source = [{ id: "h1", element: "H" }, { id: "o1", element: "O" }];
    const target = [{ id: "h2", element: "H" }, { id: "o2", element: "O" }];
    const valid = [{ from: "h1", to: "h2", element: "H" }, { from: "o1", to: "o2", element: "O" }];
    expect(validateReactionAtomPairs(valid, source, target)).toBe(true);
    expect(validateReactionAtomPairs(valid.slice(0, 1), source, target)).toBe(false);
    expect(validateReactionAtomPairs([...valid, valid[0]!], source, target)).toBe(false);
    expect(validateReactionAtomPairs([{ ...valid[0]!, element: "O" }, valid[1]!], source, target)).toBe(false);
    expect(validateReactionAtomPairs([{ ...valid[0]!, to: "o2" }, valid[1]!], source, target)).toBe(false);
  });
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
    expect(parseReactionText("Fe3+ + 3 OH- -> Fe(OH)3").reactants.map(item => item.charge)).toEqual([3, -1]);
    expect(parseReactionText("NH4+ + OH- -> NH3 + H2O").reactants[0]).toMatchObject({ formula: "NH4", charge: 1 });
  });

  it("calculates complete particle batches and leftovers", () => {
    expect(particleOutcome(REACTION_EXAMPLES.water.document)).toMatchObject({ batches: 2, remaining: { h2: 1, o2: 0 }, products: { h2o: 4 }, valid: true });
    const scaled = structuredClone(REACTION_EXAMPLES.water.document);
    [...scaled.reactants, ...scaled.products].forEach(item => { item.coefficient *= 2; });
    scaled.particleQuantities = { h2: 2, o2: 1 };
    expect(particleOutcome(scaled)).toMatchObject({ batches: 1, limiting: ["h2", "o2"], exactProportions: true, products: { h2o: 2 } });
    const excess = structuredClone(REACTION_EXAMPLES.water.document); excess.particleQuantities = { h2: 5, o2: 2 };
    expect(particleOutcome(excess)).toMatchObject({ limiting: ["o2"], exactProportions: false });
    const duplicates = structuredClone(REACTION_EXAMPLES.water.document);
    duplicates.reactants = [
      { ...duplicates.reactants[0], id: "h2-a", coefficient: 1 },
      { ...duplicates.reactants[0], id: "h2-b", coefficient: 1 },
      duplicates.reactants[1],
    ];
    duplicates.particleQuantities = { "h2-a": 2, "h2-b": 3, o2: 2 };
    expect(particleOutcome(duplicates)).toMatchObject({ batches: 2, limiting: ["o2"], remaining: { "h2-a": 1, o2: 0 }, products: { h2o: 4 } });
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

  it("distinguishes conversion assumptions from limiting-reactant calculations", () => {
    const document = structuredClone(REACTION_EXAMPLES.methane.document);
    document.quantityInputs = [{ speciesId: "ch4", amount: 2, unit: "mol", role: "initial" }];
    const result = stoichiometricOutcome(document);
    expect(result.valid).toBe(true);
    if (result.valid) expect(result).toMatchObject({ mode: "conversion", excessReactantIds: ["o2"] });
  });

  it("rejects malformed serialized documents", () => {
    expect(() => parseReactionDocument({ version: 1, reactants: [{ id: "r", formula: "Nope", coefficient: 1, charge: 0, phase: "gas" }], products: [] })).toThrow();
    expect(() => parseReactionDocument({ version: 1, reactants: [{ id: "r", formula: "H", coefficient: 1, charge: 1.5, phase: "aqueous" }], products: [] })).toThrow();
    expect(() => parseReactionDocument({ version: 1, reactants: [{ id: "r", formula: "H", coefficient: 10000, charge: 0, phase: "gas" }], products: [] })).toThrow();
  });

  it("enforces coefficient and ionic charge bounds in pasted equations", () => {
    expect(() => parseReactionText("0 H2 + O2 -> H2O")).toThrow(/whole numbers/);
    expect(() => parseReactionText("1.5 H2 + O2 -> H2O")).toThrow(/whole numbers/);
    expect(() => parseReactionText("10000 H2 + O2 -> H2O")).toThrow(/whole numbers/);
    expect(() => parseReactionText("H^9+ + OH^- -> H2O")).toThrow(/Ionic charges/);
  });

  it("grades scientific criteria separately", () => {
    const expected = REACTION_EXAMPLES.water.document;
    const actual = structuredClone(expected); actual.reactants[0].coefficient = 1;
    const grade = gradeReaction(actual, expected);
    expect(grade.criteria.reactants).toBe(true);
    expect(grade.criteria.atomConservation).toBe(false);
    expect(grade.score).toBeLessThan(1);
    const reordered = structuredClone(expected);
    reordered.reactants.reverse();
    expect(gradeReaction(reordered, expected).criteria.coefficientRatio).toBe(true);
    const wrong = structuredClone(expected); wrong.reactants[0].coefficient = 1;
    expect(gradeReaction(wrong, expected).criteria.coefficientRatio).toBe(false);
    const splitDuplicate = structuredClone(expected);
    splitDuplicate.reactants = [
      { ...splitDuplicate.reactants[0], id: "h2-a", coefficient: 1 },
      { ...splitDuplicate.reactants[0], id: "h2-b", coefficient: 1 },
      splitDuplicate.reactants[1],
    ];
    expect(gradeReaction(splitDuplicate, expected).criteria).toMatchObject({ reactants: true, coefficientRatio: true });
    const wrongSide = structuredClone(expected);
    wrongSide.products.push({ ...wrongSide.reactants[1], id: "product-o2" });
    expect(gradeReaction(wrongSide, expected).criteria).toMatchObject({ products: false, coefficientRatio: false });
  });
});

it("preserves formula subscripts separately from explicit Unicode superscript charges", () => {
  const parsed = parseReactionText("Ba²⁺ + SO4²⁻ -> BaSO4");
  expect(parsed.reactants).toMatchObject([{formula:"Ba",charge:2},{formula:"SO4",charge:-2}]);
  expect(reactionConservation(parsed).balanced).toBe(true);
  expect(parseReactionText("NH4⁺ + OH⁻ -> NH3 + H2O").reactants[0]).toMatchObject({formula:"NH4",charge:1});
});
