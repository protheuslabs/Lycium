import { describe, expect, it } from "vitest";
import { independentlySolve } from "../Practice/assessmentProceduralSolvers";
import { createProceduralPractice, generateProceduralQuestion, proceduralFamilies } from "./proceduralPractice";
import { gradeExamResponse } from "./examPrepEngine";

describe("published procedural assessment practice", () => {
  it("reproduces and independently checks each published family across representative seeds", () => {
    for (const entry of proceduralFamilies) {
      const solve = independentlySolve[entry.definition.id];
      expect(solve, entry.definition.id).toBeTypeOf("function");
      expect(entry.review.humanApproved).toBe(false);
      for (let seed = entry.review.validationSamples.firstSeed; seed < entry.review.validationSamples.firstSeed + entry.review.validationSamples.count; seed++) {
        const question = generateProceduralQuestion(entry.definition.id, seed);
        expect(generateProceduralQuestion(entry.definition.id, seed)).toEqual(question);
        const snapshot = question.procedural!;
        const expected = solve!(snapshot.values);
        expect(Math.abs(question.answer - expected)).toBeLessThanOrEqual(Math.max(1e-9, Math.abs(expected) * 1e-10));
        expect(question.explanation).not.toMatch(/\\{[^}]+\\}/);
        expect(question.prompt).not.toMatch(/\\{[^}]+\\}/);
        expect(gradeExamResponse(question, String(expected))).toBe(true);
        expect(snapshot.familyRevision).toBe(entry.revision);
      }
    }
  });

  it("saves full instance snapshots and avoids duplicate prompts within a set", () => {
    for (const entry of proceduralFamilies) {
      const form = createProceduralPractice(entry.definition.id, 4294967295);
      expect(form.questions).toHaveLength(4);
      expect(new Set(form.questions.map(question => question.prompt)).size).toBe(4);
      const restored = JSON.parse(JSON.stringify(form)) as typeof form;
      expect(restored).toEqual(form);
      expect(restored.questions.every(question => question.procedural?.familyId === entry.definition.id)).toBe(true);
    }
  });

  it("accepts numeric fractions and rejects invalid expressions", () => {
    const question = { ...generateProceduralQuestion(proceduralFamilies[0]!.definition.id, 0), answer: 0.5, tolerance: 0 };
    expect(gradeExamResponse(question, "1/2")).toBe(true);
    expect(gradeExamResponse(question, "1/0")).toBe(false);
    expect(gradeExamResponse(question, "0x1")).toBe(false);
    expect(gradeExamResponse(question, "1/2/3")).toBe(false);
  });
});
