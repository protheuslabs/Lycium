import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import proceduralFamilySchema from "../schemas/lycium-assessment-procedural-family-batch-v1.schema.json";

const script = new URL("../scripts/assessment-bank/assessment-bank.mjs", import.meta.url);
const fixture = new URL("../fixtures/valid-assessment-question-batch.json", import.meta.url);

describe("assessment bank batch pipeline", () => {
  it("validates assessment-aligned procedural family candidates", () => {
    const validate = new Ajv2020({ allErrors: true, strict: false, validateFormats: false }).compile(proceduralFamilySchema);
    const batches = ["v1", "v2", "v3"].map(version => JSON.parse(readFileSync(new URL(`../../../assessment-bank/candidates/math-procedural-families-${version}.json`, import.meta.url), "utf8")));
    for (const batch of batches) expect(validate(batch), JSON.stringify(validate.errors)).toBe(true);
    const families = batches.flatMap(batch => batch.families);
    expect(families).toHaveLength(76);
    expect(families.every(family => family.reviewStatus === "generated")).toBe(true);
  });

  it("validates a structured candidate batch without publishing it", () => {
    const result = execFileSync(process.execPath, [script.pathname, "check", fixture.pathname], { encoding: "utf8" });
    expect(result).toContain("Valid structure: contract-fixture-v1 (1 questions, 1 stimuli)");
  });

  it("rejects repeated option IDs before candidates can progress", () => {
    const root = mkdtempSync(join(tmpdir(), "lycium-assessment-bank-"));
    const batch = JSON.parse(readFileSync(fixture, "utf8"));
    batch.questions[0].interaction.options[1].id = "option-a";
    const path = join(root, "invalid-batch.json");
    writeFileSync(path, JSON.stringify(batch));
    expect(() => execFileSync(process.execPath, [script.pathname, "check", path], { encoding: "utf8", stdio: "pipe" })).toThrow(/option IDs must be unique/);
  });

  it("rejects a candidate revision that would overwrite published history", () => {
    const root = mkdtempSync(join(tmpdir(), "lycium-assessment-bank-"));
    const batch = JSON.parse(readFileSync(fixture, "utf8"));
    batch.questions[0].id = "sat-math-001";
    const path = join(root, "reused-revision.json");
    writeFileSync(path, JSON.stringify(batch));
    expect(() => execFileSync(process.execPath, [script.pathname, "check", path], { encoding: "utf8", stdio: "pipe" })).toThrow(/revision must advance beyond the published history/);
  });

  it("requires editorial approval before a candidate batch can be published", () => {
    expect(() => execFileSync(process.execPath, [script.pathname, "publish", fixture.pathname], { encoding: "utf8", stdio: "pipe" })).toThrow(/approved review/);
  });

  it("reports candidate drafts separately from the public inventory", () => {
    const result = JSON.parse(execFileSync(process.execPath, [script.pathname, "report"], { encoding: "utf8" }));
    expect(result).toMatchObject({
      publishedFixedQuestions: 278,
      availableFullLengthForms: { sat: 1, actCore: 1 },
      estimatedFreshFormCapacity: { sat: 1, actCore: 1, actWithScience: 1 },
      candidateBatches: 17,
      candidateDraftQuestions: 26,
      candidateActWritingPrompts: 20,
      candidateProceduralFamilyBatches: 3,
      candidateProceduralFamilies: 76,
      candidateUnreviewedProceduralFamilies: 76,
      candidateProceduralInstancesUnderTest: 76000,
    });
  });
});
