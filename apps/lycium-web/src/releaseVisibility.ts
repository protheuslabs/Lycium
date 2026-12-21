import toolMaturity from "./generated/toolMaturity.json";
import { PLATFORM_RELEASE_CONFIG, PLATFORM_SECTIONS, resolveApplicationVisibility, sectionAvailable, type DistributionMetadata, type PlatformSection, type VisibilityContext } from "./platformReleasePolicy";
/** Release maturity is deliberately separate from quality assessment. */
export const RELEASE_STATUSES = ["Internal", "Experimental", "Preview", "Production", "Flagship"] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

/** Application publication status controls discovery, never authorization. */
export const APPLICATION_PUBLICATION_STATUSES = ["Incubating", "Experimental", "Beta", "Published", "Featured"] as const;
export type ApplicationPublicationStatus = (typeof APPLICATION_PUBLICATION_STATUSES)[number];
export type ApplicationMaturity = "unassessed" | "M0" | "M1" | "M2" | "M3" | "M4" | "M5";
export type ApplicationQualityDimension =
  | "functionality" | "reliability" | "visualPolish" | "accessibility"
  | "mobileUsability" | "performance" | "privacy" | "security";
export const APPLICATION_QUALITY_DIMENSIONS: readonly ApplicationQualityDimension[] = [
  "functionality", "reliability", "visualPolish", "accessibility",
  "mobileUsability", "performance", "privacy", "security",
];

export type ApplicationQualityProfile = {
  state: "unassessed" | "assessed";
  /** Reuses the documented M0-M5 evidence-based maturity framework. */
  maturity?: ApplicationMaturity;
  reviewedBy?: "human" | "automated";
  assessedAt?: string;
  verificationConfidence?: "unverified" | "provisional" | "verified";
  productionVerifiedAt?: string;
  dimensions?: Partial<Record<ApplicationQualityDimension, {
    state: "unreviewed" | "meets" | "gap";
    evidence: string[];
  }>>;
  /** Any unresolved critical defect blocks public discovery. */
  criticalDefects?: string[];
  /** Deprecated compatibility field; numeric self-ratings never affect visibility. */
  score?: number;
  profileId?: string;
  /** Strategic evidence reference, excluded from publication decisions. */
  primitiveValueRef?: string;
};

export type ReleaseMetadata = {
  /** Omitted subsystem metadata keeps established discovery behavior unchanged. */
  status?: ReleaseStatus;
  /** Existing quality-profile slot, extended with evidence from the M0-M5 framework. */
  qualityProfile?: ApplicationQualityProfile;
};

export type ApplicationReleaseMetadata = {
  distribution?: DistributionMetadata;
  /** Entries without metadata are grandfathered for compatibility. New entries should explicitly start Incubating. */
  status?: ApplicationPublicationStatus;
  qualityProfile?: ApplicationQualityProfile;
};

export type ApplicationCatalogSurface = "toolsPage" | "search" | "recommendations" | "navigation" | "experimentalCatalog" | "development";

/** Central thresholds; adjust these values as evidence-backed release standards evolve. */
export const APPLICATION_VISIBILITY_THRESHOLDS: Readonly<Record<Exclude<ApplicationCatalogSurface, "development">, {
  minimumStatus: ApplicationPublicationStatus;
  minimumMaturity: Exclude<ApplicationMaturity, "unassessed">;
  requireAllDimensionEvidence: boolean;
}>> = {
  toolsPage: { minimumStatus: "Published", minimumMaturity: "M3", requireAllDimensionEvidence: true },
  search: { minimumStatus: "Published", minimumMaturity: "M3", requireAllDimensionEvidence: true },
  recommendations: { minimumStatus: "Published", minimumMaturity: "M3", requireAllDimensionEvidence: true },
  navigation: { minimumStatus: "Published", minimumMaturity: "M3", requireAllDimensionEvidence: true },
  experimentalCatalog: { minimumStatus: "Experimental", minimumMaturity: "M0", requireAllDimensionEvidence: false },
};

/** Explicit overrides for applications undergoing a reviewed release transition. */
export const APPLICATION_RELEASE_METADATA: Readonly<Record<string, ApplicationReleaseMetadata>> = {};

/** Read-only projection of the existing tool metadata, generated from its Markdown front matter. */
export function getApplicationReleaseMetadata(id: string): ApplicationReleaseMetadata | undefined {
  const explicit = APPLICATION_RELEASE_METADATA[id];
  const source = (toolMaturity as Record<string, { maturity: string; reviewDate: string | null; priority: string | null }>)[id];
  if (!source || explicit?.qualityProfile) return explicit;
  const maturity = source.maturity as ApplicationMaturity;
  return { ...explicit, qualityProfile: { state: maturity === "unassessed" ? "unassessed" : "assessed",
    maturity, ...(source.reviewDate ? { assessedAt: source.reviewDate } : {}) } };
}
export function getApplicationPriority(id: string): string | null {
  return (toolMaturity as Record<string, { priority: string | null }>)[id]?.priority ?? null;
}

/** Major product surfaces retain their pre-existing defaults until explicitly reviewed. */
export const SUBSYSTEM_RELEASE_METADATA: Readonly<Record<string, ReleaseMetadata>> = {
  courses: {}, library: {}, practice: {}, assessments: {}, tools: {}, dashboard: {},
};

/** Local development only; discovery configuration is not an authorization boundary. */
export const SHOW_ALL_SUBSYSTEMS = process.env.NEXT_PUBLIC_LYCIUM_RELEASE_VISIBILITY === "all";

export function isReleaseVisible(
  id: string,
  metadata: Readonly<Record<string, ReleaseMetadata>> = SUBSYSTEM_RELEASE_METADATA,
  showAll = SHOW_ALL_SUBSYSTEMS,
  context: VisibilityContext = {},
): boolean {
  if ((PLATFORM_SECTIONS as readonly string[]).includes(id) && !sectionAvailable(id as PlatformSection, PLATFORM_RELEASE_CONFIG, context)) return false;
  if (showAll) return true;
  const status = metadata[id]?.status;
  if (!status) return true;
  return status === "Production" || status === "Flagship";
}

export function filterReleaseVisible<T>(
  items: readonly T[],
  getId: (item: T) => string,
  metadata: Readonly<Record<string, ReleaseMetadata>> = SUBSYSTEM_RELEASE_METADATA,
  showAll = SHOW_ALL_SUBSYSTEMS,
): T[] {
  return items.filter(item => isReleaseVisible(getId(item), metadata, showAll));
}

const STATUS_RANK: Readonly<Record<ApplicationPublicationStatus, number>> = {
  Incubating: 0, Experimental: 1, Beta: 2, Published: 3, Featured: 4,
};
const MATURITY_RANK: Readonly<Record<Exclude<ApplicationMaturity, "unassessed">, number>> = {
  M0: 0, M1: 1, M2: 2, M3: 3, M4: 4, M5: 5,
};

export function applicationStatus(id: string, metadata: Readonly<Record<string, ApplicationReleaseMetadata>> = APPLICATION_RELEASE_METADATA): ApplicationPublicationStatus {
  const entry = metadata[id];
  // Preserve established entries with no assessment; new entries must be explicitly classified.
  return entry?.status ?? (entry ? "Incubating" : "Published");
}

function hasCriticalDefects(profile?: ApplicationQualityProfile): boolean {
  return Boolean(profile?.criticalDefects?.some(defect => defect.trim().length > 0));
}

function hasEvidenceBackedQuality(profile: ApplicationQualityProfile | undefined, minMaturity: Exclude<ApplicationMaturity, "unassessed">, requireAll: boolean): boolean {
  if (!profile || profile.state !== "assessed" || profile.reviewedBy !== "human" || !profile.assessedAt || !profile.maturity || profile.maturity === "unassessed") return false;
  if (MATURITY_RANK[profile.maturity] < MATURITY_RANK[minMaturity]) return false;
  if (!requireAll) return true;
  return APPLICATION_QUALITY_DIMENSIONS.every(dimension => {
    const item = profile.dimensions?.[dimension];
    return item?.state === "meets" && item.evidence.some(reference => reference.trim().length > 0);
  });
}

export function isApplicationVisible(
  id: string,
  surface: ApplicationCatalogSurface,
  metadata: Readonly<Record<string, ApplicationReleaseMetadata>> = APPLICATION_RELEASE_METADATA,
  context: VisibilityContext = {},
): boolean {
  const entry = metadata[id];
  if (surface !== "development" && !sectionAvailable("tools", PLATFORM_RELEASE_CONFIG, context)) return false;
  // Explicit distribution decisions always use the quality policy. The current
  // profile preserves legacy discovery until a curated profile is approved.
  if (entry?.distribution || PLATFORM_RELEASE_CONFIG.profile !== "current") {
    const visibility = resolveApplicationVisibility(entry ? { ...getApplicationReleaseMetadata(id), ...entry, qualityProfile: entry.qualityProfile ?? getApplicationReleaseMetadata(id)?.qualityProfile } : getApplicationReleaseMetadata(id), PLATFORM_RELEASE_CONFIG, context);
    if (surface === "development") return visibility.development;
    if (surface === "experimentalCatalog") return visibility.state === "early-access" && visibility.discoverable;
    if (!sectionAvailable("tools")) return false;
    if (PLATFORM_RELEASE_CONFIG.profile === "full-development" && visibility.development) return true;
    return surface === "search" ? visibility.searchable : surface === "recommendations" ? visibility.recommendable : visibility.discoverable;
  }
  if (surface === "development") return true;
  const status = applicationStatus(id, metadata);
  if (STATUS_RANK[status] < STATUS_RANK[APPLICATION_VISIBILITY_THRESHOLDS[surface].minimumStatus]) return false;
  // Explicitly identified critical defects block every public-facing surface, including experimental discovery.
  if (hasCriticalDefects(entry?.qualityProfile)) return false;
  // Do not withdraw established public applications merely because their assessment is incomplete.
  if (!entry) return true;
  const threshold = APPLICATION_VISIBILITY_THRESHOLDS[surface];
  return hasEvidenceBackedQuality(entry.qualityProfile, threshold.minimumMaturity, threshold.requireAllDimensionEvidence);
}

export function filterApplications<T>(
  items: readonly T[],
  getId: (item: T) => string,
  surface: ApplicationCatalogSurface,
  metadata: Readonly<Record<string, ApplicationReleaseMetadata>> = APPLICATION_RELEASE_METADATA,
  context: VisibilityContext = {},
): T[] {
  return items.filter(item => isApplicationVisible(getId(item), surface, metadata, context));
}

export type PublicationRecommendation = {
  currentStatus: ApplicationPublicationStatus;
  recommendedStatus: ApplicationPublicationStatus;
  requiresHumanApproval: true;
  reasons: string[];
};

/** Recommends (never applies) the highest maturity-aligned status supported by reviewed evidence. */
export function getPublicationRecommendation(
  id: string,
  metadata: Readonly<Record<string, ApplicationReleaseMetadata>> = APPLICATION_RELEASE_METADATA,
): PublicationRecommendation {
  const currentStatus = applicationStatus(id, metadata);
  const profile = metadata[id]?.qualityProfile;
  const reasons: string[] = [];
  if (!profile || profile.state !== "assessed" || profile.reviewedBy !== "human") reasons.push("Requires a human-reviewed quality assessment.");
  if (hasCriticalDefects(profile)) reasons.push("Resolve critical defects before public publication.");
  for (const dimension of APPLICATION_QUALITY_DIMENSIONS) {
    const evidence = profile?.dimensions?.[dimension];
    if (evidence?.state !== "meets" || !evidence.evidence.some(reference => reference.trim())) {
      reasons.push(`Add passing evidence for ${dimension}.`);
    }
  }
  if (!profile?.assessedAt) reasons.push("Record the assessment date and supporting evidence.");
  if (reasons.length) return { currentStatus, recommendedStatus: currentStatus, requiresHumanApproval: true, reasons };
  const maturity = profile?.maturity;
  const target: ApplicationPublicationStatus = maturity === "M5" || maturity === "M4" ? "Featured"
    : maturity === "M3" ? "Published" : maturity === "M2" ? "Beta"
      : maturity === "M1" ? "Experimental" : "Incubating";
  return {
    currentStatus,
    recommendedStatus: STATUS_RANK[target] > STATUS_RANK[currentStatus] ? target : currentStatus,
    requiresHumanApproval: true,
    reasons: STATUS_RANK[target] > STATUS_RANK[currentStatus]
      ? [`Evidence supports ${target}; a reviewer must approve the publication change.`]
      : [`Current ${currentStatus} status is consistent with the reviewed maturity.`],
  };
}

/** Indexing and promotion require explicit approval outside the compatibility profile. */
export function isApplicationIndexable(id: string): boolean {
  const entry = APPLICATION_RELEASE_METADATA[id];
  return isReleaseVisible("tools") && (entry?.distribution || PLATFORM_RELEASE_CONFIG.profile !== "current"
    ? resolveApplicationVisibility(getApplicationReleaseMetadata(id)).indexable : isApplicationVisible(id, "toolsPage"));
}
export function isApplicationFeatureable(id: string): boolean {
  const entry = APPLICATION_RELEASE_METADATA[id];
  return isReleaseVisible("tools") && (entry?.distribution || PLATFORM_RELEASE_CONFIG.profile !== "current"
    ? resolveApplicationVisibility(getApplicationReleaseMetadata(id)).featureable : isApplicationVisible(id, "toolsPage"));
}
export function standaloneVisibility(id: string, context: VisibilityContext = {}) {
  const entry = APPLICATION_RELEASE_METADATA[id];
  if (!sectionAvailable("tools", PLATFORM_RELEASE_CONFIG, context) && PLATFORM_RELEASE_CONFIG.profile !== "full-development") return { accessible: false, state: "internal" as const };
  if (!entry?.distribution && PLATFORM_RELEASE_CONFIG.profile === "current") return { accessible: true, state: "public" as const };
  return resolveApplicationVisibility(getApplicationReleaseMetadata(id), PLATFORM_RELEASE_CONFIG, context);
}
