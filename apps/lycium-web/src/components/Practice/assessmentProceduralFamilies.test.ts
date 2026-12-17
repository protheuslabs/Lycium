import { describe, expect, it } from "vitest";
import candidateBatch from "../../../../../assessment-bank/candidates/math-procedural-families-v1.json";
import candidateBatchV2 from "../../../../../assessment-bank/candidates/math-procedural-families-v2.json";
import candidateBatchV3 from "../../../../../assessment-bank/candidates/math-procedural-families-v3.json";
import { compileProblemType } from "./problemAuthoring";
import { generateConversionProblem } from "./conversionRuntime";

import { independentlySolve } from "./assessmentProceduralSolvers";

describe("assessment procedural family candidates", () => {
  it("generates and independently checks 10,000+ deterministic SAT/ACT instances", () => {
    const ids = new Set<string>();
    let validatedInstances = 0;
    for (const definition of [...candidateBatch.families, ...candidateBatchV2.families, ...candidateBatchV3.families]) {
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
    expect(ids.size).toBe(candidateBatch.families.length + candidateBatchV2.families.length + candidateBatchV3.families.length);
    expect(validatedInstances).toBe(candidateBatch.families.length * candidateBatch.qaInstancesPerFamily + candidateBatchV2.families.length * candidateBatchV2.qaInstancesPerFamily + candidateBatchV3.families.length * candidateBatchV3.qaInstancesPerFamily);
    expect(validatedInstances).toBeGreaterThanOrEqual(10_000);
  }, 30_000);
});
