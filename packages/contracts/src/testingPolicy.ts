export type LyciumTestingPolicyV1 = {
  format: "lycium-testing-policy";
  version: 1;
  id: string;
  revision: number;
  name: string;
  mode: "self-study" | "practice-simulation" | "proctored";
  conditions: { timing: "untimed" | "section-timed" | "whole-test-timed"; navigation: "free" | "forward-only" | "section-locked"; identityVerification: "none" | "local-attestation" | "institutional" };
  resources: { calculator: "allowed" | "approved-only" | "embedded-only" | "prohibited"; notes: "allowed" | "scratch-paper-only" | "prohibited"; externalWeb: "allowed" | "prohibited"; assistiveTechnology: "allowed" | "approved-accommodations-only" };
  environment: { secureBrowser: "none" | "recommended" | "required"; fullscreen: "none" | "recommended" | "required"; network: "online" | "offline-capable" };
  accommodations: string[];
  breaks: { permitted: boolean; timerBehavior: "pause" | "continue" | "not-applicable" };
  integrityResponse: "record-only" | "warn-and-record" | "pause-and-review" | "terminate-and-review";
};

export type LyciumAssessmentAdministrationV1 = {
  format: "lycium-assessment-administration";
  version: 1;
  id: string;
  assessmentId: string;
  assessmentRevision: number;
  policyId: string;
  policyRevision: number;
  conditionLabel: string;
  opensAt?: string;
  closesAt?: string;
  createdAt: string;
  environmentVerification?: { method: "none" | "secure-browser-server-check" | "institutional-attestation"; result: "not-checked" | "verified" | "rejected" | "unavailable"; verifiedAt?: string; verifierVersion?: string; verificationReference?: string };
  accommodationOverrides?: string[];
};

export type LyciumIntegrityEventV1 = {
  format: "lycium-integrity-event";
  version: 1;
  id: string;
  attemptId: string;
  administrationId: string;
  policyId: string;
  policyRevision: number;
  eventType: "visibility-hidden" | "visibility-restored" | "fullscreen-exited" | "secure-browser-unavailable" | "connection-lost" | "manual-observation";
  observedAt: string;
  source: "client-browser" | "secure-browser" | "proctor" | "server";
  clientEventId?: string;
  sequence?: number;
  details?: Record<string, string | number | boolean | null>;
  assessmentImpact: "none" | "warning-shown" | "attempt-paused" | "attempt-terminated";
  reviewStatus: "unreviewed" | "dismissed" | "confirmed" | "needs-follow-up";
  reviewerId?: string;
  reviewedAt?: string;
};
