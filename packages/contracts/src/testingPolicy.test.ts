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

const futureProctored: LyciumTestingPolicyV1 = {
  ...selfStudy, id: "future-proctored", name: "Institutional example", mode: "proctored",
  conditions: { timing: "whole-test-timed", navigation: "section-locked", identityVerification: "institutional" },
  resources: {
    calculator: "embedded-only", graphingTools: "allowlisted", allowedGraphingTools: ["orvane-graphing"],
    notes: "scratch-paper-only", scratchpad: "allowed", externalWeb: "allowlisted", allowedExternalDomains: ["reference.example.edu"],
    externalDocuments: "prohibited", textbooks: "prohibited", searchEngines: "prohibited", aiAssistance: "prohibited",
    lyciumApplications: "allowlisted", allowedLyciumApplications: ["orvane", "scientific-calculator"],
    referenceSheets: "allowlisted", allowedReferenceSheets: ["sat-math-reference-v1"], clipboard: "prohibited",
    fileUploads: "prohibited", fileDownloads: "prohibited", assistiveTechnology: "approved-accommodations-only",
  },
  environment: {
    secureBrowser: "required", fullscreen: "required", network: "online", camera: "required", microphone: "optional",
    screenSharing: "optional", humanProctor: "required", focusMonitoring: "observe", inactivityMonitoring: "observe",
    multipleMonitors: "single-display-required", deviceManagement: "managed-required", virtualMachine: "unverified",
  },
  recording: { audio: false, video: true, screen: false, retentionDays: 30, noticeBeforeStart: true },
  integrityEventResponses: { "camera-interrupted": "request-correction", "connection-lost": "notify-proctor", "visibility-hidden": "record-only" },
  breaks: { permitted: true, timerBehavior: "pause" }, integrityResponse: "pause-and-review",
};

describe("versioned testing policy and integrity contracts", () => {
  it("keeps self-study unrestricted by default and rejects proctoring conditions on that mode", () => {
    expect(policyValidator(selfStudy), JSON.stringify(policyValidator.errors)).toBe(true);
    expect(policyValidator({ ...selfStudy, conditions: { ...selfStudy.conditions, navigation: "section-locked" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, environment: { ...selfStudy.environment, secureBrowser: "required" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, resources: { ...selfStudy.resources, externalWeb: "prohibited" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, environment: { ...selfStudy.environment, camera: "required" } })).toBe(false);
    expect(policyValidator({ ...selfStudy, recording: { audio: false, video: true, screen: false, retentionDays: 14, noticeBeforeStart: true } })).toBe(false);
  });

  it("models explicit resource allowlists, environment requirements, notices, and per-event responses", () => {
    expect(policyValidator(futureProctored), JSON.stringify(policyValidator.errors)).toBe(true);
    expect(policyValidator({ ...futureProctored, resources: { ...futureProctored.resources, allowedExternalDomains: undefined } })).toBe(false);
    expect(policyValidator({ ...futureProctored, recording: { ...futureProctored.recording!, noticeBeforeStart: false } })).toBe(false);
    expect(policyValidator({ ...futureProctored, integrityEventResponses: { "unknown-event": "pause-attempt" } })).toBe(false);
  });

  it("pins assessment and policy revisions for an administration", () => {
    const administration: LyciumAssessmentAdministrationV1 = { format: "lycium-assessment-administration", version: 1, id: "admin-1", assessmentId: "sat-practice", assessmentRevision: 2, policyId: selfStudy.id, policyRevision: 1, conditionLabel: "Self-study", createdAt: "2026-12-12T12:00:00Z" };
    expect(administrationValidator(administration), JSON.stringify(administrationValidator.errors)).toBe(true);
  });

  it("models observation and human review separately from misconduct findings", () => {
    const event: LyciumIntegrityEventV1 = { format: "lycium-integrity-event", version: 1, id: "event-1", attemptId: "attempt-1", administrationId: "admin-1", policyId: "simulation", policyRevision: 3, eventType: "camera-interrupted", observedAt: "2026-12-12T12:05:00Z", durationMilliseconds: 2500, source: "client-browser", studentNotified: true, humanReviewRequired: false, assessmentImpact: "none", reviewStatus: "unreviewed" };
    expect(eventValidator(event), JSON.stringify(eventValidator.errors)).toBe(true);
    expect(eventValidator({ ...event, reviewStatus: "confirmed" })).toBe(false);
    expect(eventValidator({ ...event, durationMilliseconds: -1 })).toBe(false);
  });
});
