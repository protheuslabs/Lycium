import { describe, expect, it } from "vitest";
import candidateBatch from "../../../../../assessment-bank/candidates/math-procedural-families-v1.json";
import { compileProblemType } from "./problemAuthoring";
import { generateConversionProblem } from "./conversionRuntime";

type Values = Record<string, number | string>;
const independentlySolve: Record<string, (values: Values) => number> = {
  "sat-linear-model-evaluate": values => n(values, "rate") * n(values, "hours") + n(values, "base"),
  "sat-solve-linear-equation": values => (n(values, "rightSide") - n(values, "constant")) / n(values, "coefficient"),
  "sat-percent-discount": values => n(values, "price") * (100 - n(values, "discount")) / 100,
  "sat-unit-rate-distance": values => n(values, "distance") / n(values, "hours"),
  "sat-arithmetic-mean": values => (n(values, "a") + n(values, "b") + n(values, "c") + n(values, "d")) / 4,
  "sat-rectangle-area": values => n(values, "width") * n(values, "height"),
  "sat-slope-from-points": values => n(values, "rise") / n(values, "run"),
  "act-system-cost-model": values => (n(values, "total") - n(values, "fixedFee")) / n(values, "unitCost"),
  "act-right-triangle-hypotenuse": values => Math.sqrt(n(values, "legA") ** 2 + n(values, "legB") ** 2),
  "act-range-of-data": values => n(values, "maximum") - n(values, "minimum"),
  "act-probability-single-draw": values => n(values, "favorable") / (n(values, "favorable") + n(values, "unfavorable")),
};
function n(values: Values, key: string) { return Number(values[key]); }

describe("assessment procedural family candidates", () => {
  it("generates and independently checks 10,000+ deterministic SAT/ACT instances", () => {
    const ids = new Set<string>();
    let validatedInstances = 0;
    for (const definition of candidateBatch.families) {
      expect(ids.has(definition.id)).toBe(false);
      ids.add(definition.id);
      expect(definition.assessment.framework).toMatch(/^(SAT|ACT)$/);
      expect(definition.reviewStatus).toBe("generated");
      const reference = independentlySolve[definition.id];
      expect(reference, `Independent answer check missing for ${definition.id}`).toBeTypeOf("function");
      let family: ReturnType<typeof compileProblemType>;
      try { family = compileProblemType(definition); }
      catch (error) { throw new Error(`${definition.id}: ${error instanceof Error ? error.message : String(error)}`); }
      for (let seed = 0; seed < candidateBatch.qaInstancesPerFamily; seed += 1) {
        const instance = generateConversionProblem(family, seed);
        expect(generateConversionProblem(family, seed)).toEqual(instance);
        expect(instance.prompt).not.toMatch(/\{[^}]+\}/);
        expect(instance.interactions).toHaveLength(1);
        const answer = instance.interactions[0]!;
        expect(answer.type).toBe("numeric");
        if (answer.type !== "numeric") throw new Error(`${definition.id} must compile to one numeric response.`);
        const expected = reference(instance.values);
        expect(Number.isFinite(answer.expected)).toBe(true);
        expect(Math.abs(answer.expected - expected)).toBeLessThanOrEqual(Math.max(1e-9, Math.abs(expected) * 1e-10));
        validatedInstances += 1;
      }
    }
    expect(ids.size).toBe(11);
    expect(validatedInstances).toBe(candidateBatch.families.length * candidateBatch.qaInstancesPerFamily);
    expect(validatedInstances).toBeGreaterThanOrEqual(10_000);
  });
});
