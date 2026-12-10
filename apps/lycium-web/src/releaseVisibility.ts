/** Release maturity is deliberately separate from quality scoring. */
export const RELEASE_STATUSES = ["Internal", "Experimental", "Preview", "Production", "Flagship"] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export type ReleaseMetadata = {
  /** Omitted until the subsystem has been reviewed and explicitly classified. */
  status?: ReleaseStatus;
  /** Future quality gate input; it does not currently change release visibility. */
  qualityProfile?: {
    state: "unassessed" | "assessed";
    score?: number;
    profileId?: string;
  };
};

/**
 * Central subsystem classification registry. Keep unreviewed entries absent;
 * this preserves today's discovery defaults until a human reviews maturity.
 */
export const SUBSYSTEM_RELEASE_METADATA: Readonly<Record<string, ReleaseMetadata>> = {
  // Major product surfaces; intentionally unclassified pending human review.
  courses: {},
  library: {},
  practice: {},
  assessments: {},
  tools: {},
  dashboard: {},
};

/**
 * Set NEXT_PUBLIC_LYCIUM_RELEASE_VISIBILITY=all only for local development or
 * an access-controlled preview deployment. This is discovery UI configuration,
 * never an authorization boundary.
 */
export const SHOW_ALL_SUBSYSTEMS = process.env.NEXT_PUBLIC_LYCIUM_RELEASE_VISIBILITY === "all";

export function isReleaseVisible(
  id: string,
  metadata: Readonly<Record<string, ReleaseMetadata>> = SUBSYSTEM_RELEASE_METADATA,
  showAll = SHOW_ALL_SUBSYSTEMS,
): boolean {
  if (showAll) return true;
  const status = metadata[id]?.status;
  // Temporary legacy behavior until each subsystem is reviewed and classified.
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
