import { describe, expect, it } from "vitest";
import { createPlatformReleaseConfig, landingPath, navigationSections, resolveApplicationVisibility,
  sectionAvailable, validatePlatformReleaseConfig, validateReleaseThresholds, DEFAULT_RELEASE_THRESHOLDS } from "./platformReleasePolicy";
import { APPLICATION_QUALITY_DIMENSIONS, type ApplicationReleaseMetadata } from "./releaseVisibility";
import { buildReleaseReport, PROPOSED_LAUNCH_CANDIDATES } from "./releasePortfolio";
import { TOOL_REGISTRY } from "./components/Tools/toolRegistry";

const now = Date.parse("2026-12-17T12:00:00Z");
const verified: ApplicationReleaseMetadata = {
  distribution: { state: "public", approval: { author: "reviewer", date: "2026-12-10", reason: "Reviewed" } },
  qualityProfile: { state: "assessed", maturity: "M3", reviewedBy: "human", assessedAt: "2026-12-10",
    productionVerifiedAt: "2026-12-11", verificationConfidence: "verified",
    dimensions: Object.fromEntries(APPLICATION_QUALITY_DIMENSIONS.map(key => [key, { state: "meets", evidence: [`review:${key}`] }])) },
};
const config = createPlatformReleaseConfig("public-tools");
const resolve = (entry: ApplicationReleaseMetadata | undefined, context = {}) => resolveApplicationVisibility(entry, config, { now, ...context });

describe("platform release profiles", () => {
  it("supports all, selected, single and zero navigation sections with safe landing fallback", () => {
    expect(navigationSections(createPlatformReleaseConfig("current"))).toHaveLength(6);
    expect(navigationSections(config)).toEqual(["tools"]);
    const selected = createPlatformReleaseConfig("current");
    selected.landing = "library";
    selected.sections.library.enabled = false;
    selected.sections.courses.navigation = false;
    expect(navigationSections(selected)).not.toContain("library");
    expect(landingPath(selected)).toBe("/tools");
    for (const section of Object.values(selected.sections)) section.enabled = false;
    expect(navigationSections(selected)).toEqual([]);
    expect(landingPath(selected)).toBe("/");
  });
  it("validates configuration and respects authorization and preview preferences", () => {
    expect(() => validatePlatformReleaseConfig({ ...config, sections: {} })).toThrow();
    expect(() => validateReleaseThresholds({ ...DEFAULT_RELEASE_THRESHOLDS, public: 6 })).toThrow();
    const preview = createPlatformReleaseConfig("education-preview");
    preview.sections.library.release = "preview";
    expect(sectionAvailable("library", preview)).toBe(false);
    expect(sectionAvailable("library", preview, { earlyAccess: true })).toBe(true);
    preview.sections.library.authorization = "operator";
    expect(sectionAvailable("library", preview, { earlyAccess: true })).toBe(false);
    expect(sectionAvailable("library", preview, { operator: true })).toBe(true);
  });
});

describe("quality and distribution", () => {
  it("requires independent fresh evidence and explicit release approval", () => {
    expect(resolve(verified)).toMatchObject({ accessible: true, discoverable: true, indexable: true, featureable: false });
    expect(resolve(undefined)).toMatchObject({ discoverable: false, accessible: false });
    for (const qualityProfile of [
      { ...verified.qualityProfile!, maturity: "unassessed" as const },
      { ...verified.qualityProfile!, reviewedBy: "automated" as const },
      { ...verified.qualityProfile!, verificationConfidence: "provisional" as const },
      { ...verified.qualityProfile!, assessedAt: "2020-01-01" },
      { ...verified.qualityProfile!, productionVerifiedAt: "2027-01-01" },
      { ...verified.qualityProfile!, criticalDefects: ["Incorrect output"] },
    ]) expect(resolve({ ...verified, qualityProfile }).discoverable).toBe(false);
    expect(resolve({ ...verified, distribution: { state: "public" } }).discoverable).toBe(false);
    expect(resolve({ ...verified, distribution: { state: "featured" } }).featureable).toBe(false);
    expect(resolve({ ...verified, qualityProfile: { ...verified.qualityProfile!, maturity: "M4" },
      distribution: { ...verified.distribution!, state: "featured" } }).featureable).toBe(true);
  });
  it("separates direct access, opt-in, retirement, and embedding", () => {
    expect(resolve({ distribution: { state: "unlisted" } })).toMatchObject({ accessible: true, searchable: false, indexable: false });
    const early: ApplicationReleaseMetadata = { ...verified, qualityProfile: { ...verified.qualityProfile!, maturity: "M2" }, distribution: { ...verified.distribution!, state: "early-access" } };
    expect(resolve(early).accessible).toBe(false);
    expect(resolve(early, { earlyAccess: true })).toMatchObject({ accessible: true, discoverable: true, indexable: false });
    expect(resolve({ distribution: { state: "retired" } }, { operator: true })).toMatchObject({ accessible: false, embeddable: true });
  });
  it("suppresses verified regressions and honors expiring overrides without altering maturity", () => {
    expect(resolve({ ...verified, distribution: { ...verified.distribution!, criticalRegression: { reason: "Data loss", evidence: "test:123", verifiedAt: "2026-12-12", suppress: true } } }).discoverable).toBe(false);
    const override = { state: "unlisted" as const, previousState: "public" as const, author: "operator", date: "2026-12-12", reason: "Launch hold" };
    expect(resolve({ ...verified, distribution: { ...verified.distribution!, override } })).toMatchObject({ state: "unlisted", discoverable: false, accessible: true });
    expect(resolve({ ...verified, distribution: { ...verified.distribution!, override: { ...override, expiresAt: "2026-12-13" } } }).state).toBe("public");
    expect(resolve({ ...verified, distribution: { ...verified.distribution!, state: "retired", override } }).state).toBe("retired");
  });
  it("reports real inventory and never promotes candidates without evidence", () => {
    const report = buildReleaseReport(TOOL_REGISTRY, config, {}, { now });
    expect(report.total).toBe(TOOL_REGISTRY.length);
    expect(report.unassessed).toBe(report.total);
    expect(report.rows.every(row => !row.eligibleForPublic)).toBe(true);
    expect(PROPOSED_LAUNCH_CANDIDATES.every(id => TOOL_REGISTRY.some(app => app.id === id))).toBe(true);
  });
});

describe("regression suppression proposals", () => {
  it("requires explicit policy and verified, fresh, critical production evidence", async () => {
    const { regressionSuppressionProposal } = await import("./platformReleasePolicy");
    const evidence = { applicationId: "example", environment: "production" as const, verified: true,
      severity: "critical" as const, category: "integrity" as const, evidence: "run:123", checkedAt: "2026-12-16", reason: "Data loss" };
    expect(regressionSuppressionProposal(evidence, { enabled: true, maxAgeDays: 7 }, now)).toMatchObject({ suppress: true, evidence: "run:123" });
    expect(regressionSuppressionProposal(evidence, { enabled: false, maxAgeDays: 7 }, now)).toBeUndefined();
    for (const patch of [{ verified: false }, { environment: "development" as const }, { severity: "warning" as const },
      { category: "other" as const }, { checkedAt: "2020-01-01" }]) {
      expect(regressionSuppressionProposal({ ...evidence, ...patch }, { enabled: true, maxAgeDays: 7 }, now)).toBeUndefined();
    }
  });
});
