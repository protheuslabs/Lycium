import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import schema from "../schemas/lycium-assessment-blueprint-v1.schema.json";
import { resolveAssessmentSectionPlan, type AssessmentBlueprint } from "./assessmentBlueprint";

const root = resolve(import.meta.dirname, "../../../");
const loadBlueprint = (file: string) => JSON.parse(readFileSync(resolve(root, `docs/assessments/blueprints/${file}`), "utf8")) as AssessmentBlueprint;
const validate = new Ajv2020({ allErrors: true, strict: false, validateFormats: false }).compile(schema);

describe("assessment blueprint contracts", () => {
  it.each(["sat-digital-current.json", "act-enhanced-current.json"])("validates and compiles %s", file => {
    const blueprint = loadBlueprint(file);
    expect(validate(blueprint), JSON.stringify(validate.errors)).toBe(true);
    for (const section of blueprint.sections) {
      const plan = resolveAssessmentSectionPlan(blueprint, section.id);
      expect(plan.questionCount).toBe(section.questionCount);
      expect(plan.durationSeconds).toBe(section.minutes * 60);
    }
  });

  it("rejects a blueprint section whose modules fail to cover its declared questions", () => {
    const blueprint = loadBlueprint("sat-digital-current.json");
    blueprint.sections[0]!.modules![1]!.questionCount -= 1;
    expect(() => resolveAssessmentSectionPlan(blueprint, "reading-writing")).toThrow(/modules total 53/);
  });
});
