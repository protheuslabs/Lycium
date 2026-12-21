import { APPLICATION_RELEASE_METADATA, APPLICATION_QUALITY_DIMENSIONS, getApplicationReleaseMetadata, getApplicationPriority, type ApplicationReleaseMetadata } from "./releaseVisibility";
import { PLATFORM_RELEASE_CONFIG, resolveApplicationVisibility, type PlatformReleaseConfig, type VisibilityContext } from "./platformReleasePolicy";

export type PortfolioApplication = { id: string; name: string; subject: string };
/** Candidates for review only. Inclusion never grants release approval. */
export const PROPOSED_LAUNCH_CANDIDATES = [
  "pdf-organizer", "ocr-scanner", "text-to-speech-reader", "transcription-studio",
  "pomodoro-timer", "flashcards", "job-tracker", "json-studio", "qr-generator",
  "orvane", "invoice-studio", "sql-scratchpad", "scientific-calculator", "unit-converter",
] as const;

export function buildReleaseReport(
  applications: readonly PortfolioApplication[],
  config: PlatformReleaseConfig = PLATFORM_RELEASE_CONFIG,
  metadata: Readonly<Record<string, ApplicationReleaseMetadata>> = APPLICATION_RELEASE_METADATA,
  context: VisibilityContext = {},
) {
  const rows = applications.map(app => {
    const entry = metadata[app.id] ?? (metadata === APPLICATION_RELEASE_METADATA ? getApplicationReleaseMetadata(app.id) : undefined);
    const profile = entry?.qualityProfile;
    const visibility = resolveApplicationVisibility(entry, config, context);
    const meets = APPLICATION_QUALITY_DIMENSIONS.filter(key => profile?.dimensions?.[key]?.state === "meets" &&
      profile.dimensions[key]?.evidence.some(item => item.trim())).length;
    return { ...app, priority: getApplicationPriority(app.id), maturity: profile?.maturity ?? "unassessed", qualityScore: profile?.score ?? null,
      evidenceDimensions: meets, verification: profile?.verificationConfidence ?? "unverified",
      lastReview: profile?.assessedAt ?? null, productionVerification: profile?.productionVerifiedAt ?? null,
      release: visibility.state, override: entry?.distribution?.override ?? null,
      criticalIssues: profile?.criticalDefects ?? [], regression: entry?.distribution?.criticalRegression ?? null,
      eligibleForPublic: visibility.eligibleForPublic, discoverable: visibility.discoverable,
      missingCapabilities: APPLICATION_QUALITY_DIMENSIONS.filter(key => profile?.dimensions?.[key]?.state === "gap"), reasons: visibility.reasons,
      recommendedAction: visibility.discoverable ? "Monitor production" : "Review evidence and release approval",
      launchCandidate: (PROPOSED_LAUNCH_CANDIDATES as readonly string[]).includes(app.id) };
  });
  const states = ["internal", "unlisted", "early-access", "public", "featured", "retired"] as const;
  return { profile: config.profile, sections: config.sections, total: rows.length,
    counts: Object.fromEntries(states.map(state => [state, rows.filter(row => row.release === state).length])),
    unassessed: rows.filter(row => row.maturity === "unassessed").length, rows };
}
