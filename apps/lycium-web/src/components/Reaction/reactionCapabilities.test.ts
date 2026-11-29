import { describe, expect, it } from "vitest";
import { enforceReactionCapabilities, resolveReactionCapabilities } from "./reactionCapabilities";
import { REACTION_EXAMPLES } from "./reactionModel";

describe("reaction capabilities", () => {
  it("enforces read-only permissions at the document operation boundary", () => {
    const current = structuredClone(REACTION_EXAMPLES.water.document), proposed = structuredClone(current);
    proposed.reactants[0].formula = "N2";
    proposed.reactants[0].coefficient = 99;
    expect(enforceReactionCapabilities(current, proposed, resolveReactionCapabilities("readonly"))).toBe(current);
  });

  it("independently enforces formula and coefficient permissions", () => {
    const current = structuredClone(REACTION_EXAMPLES.water.document), proposed = structuredClone(current);
    proposed.reactants[0].formula = "N2";
    proposed.reactants[0].coefficient = 7;
    const capabilities = resolveReactionCapabilities("assessment", { formulaEditing:false, coefficientEditing:true });
    const allowed = enforceReactionCapabilities(current, proposed, capabilities);
    expect(allowed.reactants[0]).toMatchObject({ formula:"H2", coefficient:7 });
  });
});
