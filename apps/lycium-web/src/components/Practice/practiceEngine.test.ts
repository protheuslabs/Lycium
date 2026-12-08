import { describe, expect, it } from "vitest";
import { checkPracticeAnswer, generateProblem, getProgressiveHints, parsePracticeConfig, practiceCatalog, type LegacyPracticeConfig } from "./practiceEngine";

describe("practice generation", () => {
  it("reproduces problems from exported settings and seed", () => {
    for (const skill of practiceCatalog.filter((item): item is LegacyPracticeConfig => item.version !== 3)) {
      const restored = parsePracticeConfig(JSON.parse(JSON.stringify(skill)));
      const problems = Array.from({ length: 100 }, (_, seed) => {
        const problem = generateProblem(skill, seed);
        expect(generateProblem(restored, seed)).toEqual(problem);
        expect(problem.given).toBeGreaterThanOrEqual(skill.given.min);
        expect(problem.given).toBeLessThanOrEqual(skill.given.max);
        expect(problem.factor).toBeGreaterThanOrEqual(skill.factor.min);
        expect(problem.factor).toBeLessThanOrEqual(skill.factor.max);
        const expected = skill.version === 2 ? problem.given / 100 * 44 : skill.operation === "divide"
          ? problem.given / problem.factor : problem.given * problem.factor;
        expect(problem.expected).toBe(expected.toFixed(skill.answer.decimals));
        return problem;
      });
      expect(new Set(problems.map(problem => problem.expected)).size).toBeGreaterThan(1);
    }
  });

  it("rejects invalid settings and seeds", () => {
    const skill = practiceCatalog.find((item): item is LegacyPracticeConfig => item.version !== 3)!;
    expect(() => parsePracticeConfig({ ...skill, factor: { ...skill.factor, min: 0 } })).toThrow();
    expect(() => generateProblem(skill, -1)).toThrow();
  });

  it("accepts equivalent numeric notation and distinguishes malformed input", () => {
    expect(checkPracticeAnswer("2.50e-1", "0.25")).toBe("correct");
    expect(checkPracticeAnswer("0.26", "0.25")).toBe("incorrect");
    expect(checkPracticeAnswer("0.25 mol", "0.25")).toBe("invalid");
  });

  it("reveals deterministic staged hints without including the generated answer", () => {
    const skill = practiceCatalog.find((item): item is LegacyPracticeConfig => item.version !== 3)!;
    const problem = generateProblem(skill, 42);
    const hints = getProgressiveHints(skill, problem);
    expect(hints).toHaveLength(2);
    expect(hints[0]).toBe(skill.hint);
    expect(hints[1]).toContain(String(problem.given));
    expect(hints[1]).not.toContain(problem.expected);

    const authored = practiceCatalog.find(item => item.version === 3);
    if (authored?.version === 3) {
      expect(getProgressiveHints(authored, generateProblem(authored, 42))).toEqual(authored.metadata?.hints);
    }
  });
});
