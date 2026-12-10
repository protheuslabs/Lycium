import { describe, expect, it } from "vitest";
import { filterApplications, filterReleaseVisible, getPublicationRecommendation, isApplicationVisible, isReleaseVisible, SUBSYSTEM_RELEASE_METADATA, type ApplicationQualityDimension, type ApplicationQualityProfile, type ApplicationReleaseMetadata, type ReleaseMetadata } from "./releaseVisibility";

const metadata: Readonly<Record<string, ReleaseMetadata>> = {
  internal: { status: "Internal" },
  experimental: { status: "Experimental" },
  preview: { status: "Preview" },
  production: { status: "Production" },
  flagship: { status: "Flagship" },
};

describe("release visibility", () => {
  it("shows only Production and Flagship in public mode for classified subsystems", () => {
    const ids = Object.keys(metadata);
    expect(filterReleaseVisible(ids, id => id, metadata, false)).toEqual(["production", "flagship"]);
  });

  it("starts with the major product surfaces unclassified to preserve their current public defaults", () => {
    expect(Object.keys(SUBSYSTEM_RELEASE_METADATA)).toEqual(["courses", "library", "practice", "assessments", "tools", "dashboard"]);
    expect(Object.values(SUBSYSTEM_RELEASE_METADATA).every(entry => entry.status === undefined)).toBe(true);
  });

  it("shows all classified subsystems in developer/authorized preview mode", () => {
    const ids = Object.keys(metadata);
    expect(filterReleaseVisible(ids, id => id, metadata, true)).toEqual(ids);
  });

  it("preserves current discovery defaults for unclassified subsystems", () => {
    expect(isReleaseVisible("not-reviewed", {}, false)).toBe(true);
  });

  it("does not use quality profile data as a substitute for release status", () => {
    expect(isReleaseVisible("quality-only", { "quality-only": { qualityProfile: { state: "assessed", score: 5 } } }, false)).toBe(true);
  });
});

const allDimensions = Object.fromEntries(([
  "functionality", "reliability", "visualPolish", "accessibility",
  "mobileUsability", "performance", "privacy", "security",
] as ApplicationQualityDimension[]).map(dimension => [dimension, { state: "meets", evidence: [`review:${dimension}`] }])) as NonNullable<ApplicationQualityProfile["dimensions"]>;

const reviewedPublished: ApplicationReleaseMetadata = {
  status: "Published",
  qualityProfile: { state: "assessed", maturity: "M3", reviewedBy: "human", assessedAt: "2026-12-10", dimensions: allDimensions, criticalDefects: [] },
};

describe("quality-gated application visibility", () => {
  it("keeps unclassified established entries visible but defaults explicit new entries to Incubating", () => {
    expect(isApplicationVisible("legacy-tool", "toolsPage", {})).toBe(true);
    expect(isApplicationVisible("new-tool", "toolsPage", { "new-tool": { qualityProfile: { state: "unassessed" } } })).toBe(false);
  });

  it("requires human-reviewed maturity and evidence for public surfaces", () => {
    expect(isApplicationVisible("ready", "toolsPage", { ready: reviewedPublished })).toBe(true);
    expect(isApplicationVisible("self-rated", "toolsPage", { "self-rated": { ...reviewedPublished, qualityProfile: { ...reviewedPublished.qualityProfile!, reviewedBy: "automated" } } })).toBe(false);
  });

  it("blocks critical defects while leaving the complete development catalog available", () => {
    const metadata = { blocked: { ...reviewedPublished, qualityProfile: { ...reviewedPublished.qualityProfile!, criticalDefects: ["Data exposure"] } } };
    expect(isApplicationVisible("blocked", "toolsPage", metadata)).toBe(false);
    expect(isApplicationVisible("blocked", "experimentalCatalog", metadata)).toBe(false);
    expect(isApplicationVisible("blocked", "development", metadata)).toBe(true);
  });

  it("keeps experimental entries out of published discovery and offers human-reviewed recommendations", () => {
    const metadata = { beta: { ...reviewedPublished, status: "Beta" as const } };
    expect(filterApplications(["beta"], id => id, "toolsPage", metadata)).toEqual([]);
    expect(isApplicationVisible("beta", "experimentalCatalog", metadata)).toBe(true);
    expect(getPublicationRecommendation("beta", metadata)).toMatchObject({ recommendedStatus: "Published", requiresHumanApproval: true });
  });
});
