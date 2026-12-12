import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import type { LyciumAssessmentAdministrationV1, LyciumIntegrityEventV1, LyciumTestingPolicyV1 } from "./testingPolicy";

const readSchema = (name: string) => JSON.parse(readFileSync(new URL(`../schemas/${name}`, import.meta.url), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
const policyValidator = ajv.compile(readSchema("lycium-testing-policy-v1.schema.json"));
const administrationValidator = ajv.compile(readSchema("lycium-assessment-administration-v1.schema.json"));
const eventValidator = ajv.compile(readSchema("lycium-integrity-event-v1.schema.json"));

const selfStudy: LyciumTestingPolicyV1 = {
  format: "lycium-testing-policy", version: 1, id: "self-study", revision: 1, name: "Unrestricted practice", mode: "self-study",
  conditions: { timing: "untimed", navigation: "free", identityVerification: "none" },
  resources: { calculator: "allowed", notes: "allowed", externalWeb: "allowed", assistiveTechnology: "allowed" },
  environment: { secureBrowser: "none", fullscreen: "none", network: "online" }, accommodations: [],
  breaks: { permitted: true, timerBehavior: "not-applicable" }, integrityResponse: "record-only",
};

describe("versioned testing policy and integrity contracts", () => {
  it("keeps self-study unrestricted by default and rejects proctoring conditions on that mode", () => {
    expect(policyValidator(selfStudy), JSON.stringify(policyValidator.errors)).toBe(true);
    expect(policyValidator({ ...selfStudy, conditions: { ...selfStudy.conditions, navigation: "section-locked" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, environment: { ...selfStudy.environment, secureBrowser: "required" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, resources: { ...selfStudy.resources, externalWeb: "prohibited" } })).toBe(false);
  });

  it("pins assessment and policy revisions for an administration", () => {
    const administration: LyciumAssessmentAdministrationV1 = { format: "lycium-assessment-administration", version: 1, id: "admin-1", assessmentId: "sat-practice", assessmentRevision: 2, policyId: selfStudy.id, policyRevision: 1, conditionLabel: "Self-study", createdAt: "2026-12-12T12:00:00Z" };
    expect(administrationValidator(administration), JSON.stringify(administrationValidator.errors)).toBe(true);
  });

  it("models observation and human review separately from misconduct findings", () => {
    const event: LyciumIntegrityEventV1 = { format: "lycium-integrity-event", version: 1, id: "event-1", attemptId: "attempt-1", administrationId: "admin-1", policyId: "simulation", policyRevision: 3, eventType: "visibility-hidden", observedAt: "2026-12-12T12:05:00Z", source: "client-browser", assessmentImpact: "none", reviewStatus: "unreviewed" };
    expect(eventValidator(event), JSON.stringify(eventValidator.errors)).toBe(true);
    expect(eventValidator({ ...event, reviewStatus: "confirmed" })).toBe(false);
  });
});
