import type { ApplicationMaturity, ApplicationReleaseMetadata } from "./releaseVisibility";

export const PLATFORM_SECTIONS = ["tools", "courses", "library", "practice", "assessments", "dashboard"] as const;
export type PlatformSection = (typeof PLATFORM_SECTIONS)[number];
export const RELEASE_PROFILES = ["current", "public-tools", "education-preview", "full-development"] as const;
export type ReleaseProfile = (typeof RELEASE_PROFILES)[number];
export const DISTRIBUTION_STATES = ["internal", "unlisted", "early-access", "public", "featured", "retired"] as const;
export type DistributionState = (typeof DISTRIBUTION_STATES)[number];
export type SectionAuthorization = "none" | "authenticated" | "operator";
export type SectionConfig = {
  enabled: boolean; public: boolean; navigation: boolean; release: "internal" | "preview" | "public";
  label: string; order: number; landing: boolean; authorization: SectionAuthorization;
};
export type PlatformReleaseConfig = {
  profile: ReleaseProfile;
  landing: PlatformSection | "home";
  omitSingleNavigation: boolean;
  sections: Record<PlatformSection, SectionConfig>;
};
export type ReleaseApproval = { author: string; date: string; reason: string; evidence?: string };
export type DistributionOverride = ReleaseApproval & {
  state: DistributionState; previousState: DistributionState; expiresAt?: string;
};
export type DistributionMetadata = {
  state: DistributionState; approval?: ReleaseApproval; override?: DistributionOverride;
  criticalRegression?: { reason: string; evidence: string; verifiedAt: string; suppress: boolean };
};
export type VisibilityContext = { authenticated?: boolean; operator?: boolean; earlyAccess?: boolean; now?: number };

const SECTION_DETAILS: Record<PlatformSection, { label: string; order: number; path: string }> = {
  tools: { label: "Tools", order: 0, path: "/tools" },
  courses: { label: "Courses", order: 1, path: "/catalog" },
  library: { label: "Library", order: 2, path: "/library" },
  practice: { label: "Practice", order: 3, path: "/practice" },
  assessments: { label: "Assessments", order: 4, path: "/assessments" },
  dashboard: { label: "Dashboard", order: 5, path: "/dashboard" },
};
export const SECTION_PATHS: Readonly<Record<PlatformSection, string>> = Object.fromEntries(
  PLATFORM_SECTIONS.map(id => [id, SECTION_DETAILS[id].path]),
) as Record<PlatformSection, string>;

export function createPlatformReleaseConfig(profile: ReleaseProfile = "current"): PlatformReleaseConfig {
  const sections = Object.fromEntries(PLATFORM_SECTIONS.map(id => {
    const enabled = profile !== "public-tools" || id === "tools";
    return [id, { enabled, public: enabled, navigation: enabled, release: enabled ? "public" : "internal",
      label: SECTION_DETAILS[id].label, order: SECTION_DETAILS[id].order, landing: enabled, authorization: "none" }];
  })) as Record<PlatformSection, SectionConfig>;
  return { profile, landing: profile === "current" ? "home" : "tools", omitSingleNavigation: true, sections };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && values.includes(value as T);
}
export function validatePlatformReleaseConfig(value: unknown): PlatformReleaseConfig {
  if (!isRecord(value) || !member(RELEASE_PROFILES, value.profile) ||
      !(value.landing === "home" || member(PLATFORM_SECTIONS, value.landing)) ||
      typeof value.omitSingleNavigation !== "boolean" || !isRecord(value.sections)) throw new Error("Invalid platform release configuration.");
  for (const id of PLATFORM_SECTIONS) {
    const s = value.sections[id];
    if (!isRecord(s) || ["enabled", "public", "navigation", "landing"].some(key => typeof s[key] !== "boolean") ||
        !member(["internal", "preview", "public"], s.release) || !member(["none", "authenticated", "operator"], s.authorization) ||
        typeof s.label !== "string" || !s.label.trim() || !Number.isFinite(s.order)) throw new Error(`Invalid section configuration: ${id}`);
  }
  return value as PlatformReleaseConfig;
}
function loadConfig(): PlatformReleaseConfig {
  const profile = process.env.NEXT_PUBLIC_LYCIUM_RELEASE_PROFILE ?? "current";
  if (!member(RELEASE_PROFILES, profile)) throw new Error("Unknown Lycium release profile.");
  const raw = process.env.NEXT_PUBLIC_LYCIUM_VISIBILITY_CONFIG;
  return raw ? validatePlatformReleaseConfig(JSON.parse(raw)) : createPlatformReleaseConfig(profile);
}
export const PLATFORM_RELEASE_CONFIG = loadConfig();

export function sectionAvailable(id: PlatformSection, config = PLATFORM_RELEASE_CONFIG, context: VisibilityContext = {}): boolean {
  const section = config.sections[id];
  if (!section.enabled || !section.public || section.release === "internal") return false;
  if (section.authorization === "operator" && !context.operator) return false;
  if (section.authorization === "authenticated" && !context.authenticated && !context.operator) return false;
  if (section.release === "preview" && !context.earlyAccess && !context.operator) return false;
  return true;
}
export function navigationSections(config = PLATFORM_RELEASE_CONFIG, context: VisibilityContext = {}): PlatformSection[] {
  return PLATFORM_SECTIONS.filter(id => sectionAvailable(id, config, context) && config.sections[id].navigation)
    .sort((a, b) => config.sections[a].order - config.sections[b].order || PLATFORM_SECTIONS.indexOf(a) - PLATFORM_SECTIONS.indexOf(b));
}
export function landingPath(config = PLATFORM_RELEASE_CONFIG, context: VisibilityContext = {}): string {
  if (config.landing === "home") return "/";
  const eligible = PLATFORM_SECTIONS.filter(id => sectionAvailable(id, config, context) && config.sections[id].landing)
    .sort((a, b) => config.sections[a].order - config.sections[b].order || PLATFORM_SECTIONS.indexOf(a) - PLATFORM_SECTIONS.indexOf(b));
  return eligible.length ? SECTION_PATHS[eligible.includes(config.landing) ? config.landing : eligible[0]!] : "/";
}

export const DEFAULT_RELEASE_THRESHOLDS = { earlyAccess: 2, public: 3, featured: 4, maxReviewAgeDays: 180, maxProductionAgeDays: 90 };
export type ReleaseThresholds = typeof DEFAULT_RELEASE_THRESHOLDS;
export function validateReleaseThresholds(value: unknown): ReleaseThresholds {
  if (!isRecord(value)) throw new Error("Invalid release thresholds.");
  for (const key of Object.keys(DEFAULT_RELEASE_THRESHOLDS)) {
    const n = value[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || (key === "earlyAccess" || key === "public" || key === "featured" ? n > 5 : n > 3650)) throw new Error(`Invalid release threshold: ${key}`);
  }
  const result = value as ReleaseThresholds;
  if (result.earlyAccess > result.public || result.public > result.featured) throw new Error("Release thresholds must be ordered.");
  return result;
}
export const RELEASE_THRESHOLDS = process.env.NEXT_PUBLIC_LYCIUM_RELEASE_THRESHOLDS
  ? validateReleaseThresholds(JSON.parse(process.env.NEXT_PUBLIC_LYCIUM_RELEASE_THRESHOLDS)) : DEFAULT_RELEASE_THRESHOLDS;
const rank: Record<ApplicationMaturity, number> = { unassessed: -1, M0: 0, M1: 1, M2: 2, M3: 3, M4: 4, M5: 5 };
function validDate(date: string | undefined, now: number, days: number): boolean {
  const time = date ? Date.parse(date) : NaN;
  return Number.isFinite(time) && time <= now && now - time <= days * 86400000;
}
export type ApplicationVisibility = {
  accessible: boolean; discoverable: boolean; searchable: boolean; indexable: boolean;
  recommendable: boolean; featureable: boolean; embeddable: boolean; development: boolean; eligibleForPublic: boolean;
  state: DistributionState; reasons: string[];
};
export function resolveApplicationVisibility(
  entry: ApplicationReleaseMetadata | undefined, config = PLATFORM_RELEASE_CONFIG,
  context: VisibilityContext = {}, thresholds = RELEASE_THRESHOLDS,
): ApplicationVisibility {
  const now = context.now ?? Date.now();
  const distribution = entry?.distribution;
  let state: DistributionState = distribution?.state ?? "internal";
  const override = distribution?.override;
  if (state !== "retired" && override && override.author.trim() && override.reason.trim() && Number.isFinite(Date.parse(override.date)) && Date.parse(override.date) <= now &&
      (!override.expiresAt || Date.parse(override.expiresAt) > now)) state = override.state;
  const profile = entry?.qualityProfile;
  const reasons: string[] = [];
  const critical = Boolean(profile?.criticalDefects?.some(item => item.trim())) ||
    Boolean(distribution?.criticalRegression?.suppress && distribution.criticalRegression.evidence.trim());
  const reviewed = profile?.state === "assessed" && profile.reviewedBy === "human" &&
    profile.verificationConfidence === "verified" && validDate(profile.assessedAt, now, thresholds.maxReviewAgeDays);
  const productionVerified = validDate(profile?.productionVerifiedAt, now, thresholds.maxProductionAgeDays);
  const maturity = rank[profile?.maturity ?? "unassessed"];
  const approved = Boolean(distribution?.approval?.author.trim() && distribution.approval.reason.trim() &&
    Number.isFinite(Date.parse(distribution.approval.date)) && Date.parse(distribution.approval.date) <= now);
  if (!distribution) reasons.push("No explicit distribution approval.");
  if (!reviewed) reasons.push("Fresh, human-reviewed verified maturity evidence required.");
  if (!productionVerified) reasons.push("Recent production verification required.");
  if (critical) reasons.push("Critical defect or verified regression blocks discovery.");
  if (!approved) reasons.push("Explicit release approval required.");
  const dimensions = profile?.dimensions;
  const complete = Boolean(dimensions && ["functionality", "reliability", "visualPolish", "accessibility", "mobileUsability", "performance", "privacy", "security"]
    .every(key => { const dimension = dimensions[key as keyof typeof dimensions]; return dimension?.state === "meets" && dimension.evidence.some(item => item.trim()); }));
  if (!complete) reasons.push("Passing evidence required for all quality dimensions.");
  const active = state !== "retired";
  const internalAccess = Boolean(context.operator || (config.profile === "full-development" && state !== "retired"));
  const eligible = approved && reviewed && productionVerified && complete && !critical;
  const publicState = state === "public" || state === "featured";
  const eligibleForPublic = active && reviewed && productionVerified && complete && !critical && maturity >= thresholds.public;
  if (maturity < thresholds.public) reasons.push("Maturity is below the public threshold.");
  if (!publicState) reasons.push("Distribution is not approved for public discovery.");
  const discoverable = eligibleForPublic && eligible && publicState;
  const early = state === "early-access" && approved && reviewed && !critical && maturity >= thresholds.earlyAccess && Boolean(context.earlyAccess || context.operator);
  return {
    state, reasons, eligibleForPublic, accessible: active && (state === "unlisted" || discoverable || early || internalAccess),
    discoverable: discoverable || early, searchable: discoverable || early, indexable: discoverable,
    recommendable: discoverable, featureable: discoverable && state === "featured" && maturity >= thresholds.featured,
    // Standalone distribution never disables existing public artifact embeds.
    embeddable: true, development: active && internalAccess,
  };
}

export type RegressionEvidence = {
  applicationId: string; environment: "production" | "development"; verified: boolean;
  severity: "critical" | "warning"; category: "essential" | "integrity" | "security" | "privacy" | "correctness" | "availability" | "other";
  evidence: string; checkedAt: string; reason: string;
};
/** Produces a suppression proposal only for independently verified, scoped production failures. */
export function regressionSuppressionProposal(
  evidence: RegressionEvidence, policy: { enabled: boolean; maxAgeDays: number }, now = Date.now(),
): DistributionMetadata["criticalRegression"] {
  if (!policy.enabled || !evidence.applicationId.trim() || evidence.environment !== "production" ||
      !evidence.verified || evidence.severity !== "critical" || evidence.category === "other" ||
      !evidence.evidence.trim() || !evidence.reason.trim() || !validDate(evidence.checkedAt, now, policy.maxAgeDays)) return undefined;
  return { reason: evidence.reason, evidence: evidence.evidence, verifiedAt: evidence.checkedAt, suppress: true };
}
