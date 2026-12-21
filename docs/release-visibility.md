# Progressive release visibility

Development, deployment, maturity, distribution approval, and discoverability are separate decisions. The default `current` profile preserves existing discovery. Changing a profile is a release decision. The Tools-only profile is a preview until the launch cohort is approved.

## Configuration

`apps/lycium-web/src/platformReleasePolicy.ts` defines the validated section configuration, profiles, thresholds, resolution and regression proposal rules. Tool identities remain in the existing tool registry. `releaseVisibility.ts` holds the existing quality profiles and the distribution decisions for each registered ID. The generated `toolMaturity.json` projects existing Markdown front matter using `node scripts/generate-tool-maturity.mjs`. The existing metadata check verifies its freshness. No maturity or production evidence has been inferred from a build.

Build-time variables are supported on GitHub Pages.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_LYCIUM_RELEASE_PROFILE` | `current`, `public-tools`, `education-preview`, or `full-development` |
| `NEXT_PUBLIC_LYCIUM_VISIBILITY_CONFIG` | Optional complete JSON configuration, validated at build |
| `NEXT_PUBLIC_LYCIUM_RELEASE_THRESHOLDS` | Optional JSON with earlyAccess, public, featured, maxReviewAgeDays, maxProductionAgeDays |
| `NEXT_PUBLIC_LYCIUM_ENABLE_RELEASE_PREVIEW` | Set to 1 to include the read-only proposal interface in a production build |

The development preview is at `/dev/release-visibility`. It edits a local draft, previews navigation, and exports validated configuration, reports and override proposals. Review and commit proposals through the normal release process. It cannot write production configuration. The production preview is omitted by default. Full-development is intended for a trusted development deployment, never a public launch.

## Resolution

Section availability and authorization determine navigation. Distribution state and explicit approval are separate from maturity. Public discovery requires fresh human-reviewed verified evidence, recent production verification, passing evidence in all quality dimensions, no critical defect or suppressed regression, and at least M3. Featured promotion additionally requires featured approval and M4. Early access requires opt-in and M2 with reviewed evidence. Unlisted routes remain directly accessible and are excluded from discovery and indexing. Retired routes show guidance. An override records author, reason, date, previous state and optional expiration. It cannot restore a retired application or bypass quality gates. Regression proposals require an explicitly enabled policy and fresh verified critical production evidence. They do not mutate release data automatically.

The compatibility profile preserves previously unclassified applications. Strict profiles treat them as internal. Existing embedded routes remain independent of standalone distribution so published artifacts continue to work.

## Security and deployment

Client configuration, noindex, and hidden links do not protect code, data, or routes. Use authenticated backend authorization for confidential material. The existing client session can control presentation of signed-in sections, but operator authorization is not available on the static site. Never put secrets in public environment variables or exported proposals. GitHub Pages requires a rebuild to apply configuration. This implementation uses existing TypeScript and registries without a new feature-flag service or dependency.

## Launch review

The proposed candidate list in `releasePortfolio.ts` is a review queue, not an approved cohort. It includes PDF Organizer, OCR Scanner, Speech Studio, Transcription Studio, Pomodoro, Flashcards, Job Search CRM, JSON Studio, QR Generator, Orvane, Invoice Studio, SQL Scratchpad, Scientific Calculator and Unit Converter. No candidate has been promoted by this change. Review actual task output, persistence, accessibility, mobile behavior, privacy and production availability before recording evidence and approving a release. Preserve the portfolio freeze and count hidden applications in the development inventory.

Use the preview to examine the Tools-only navigation and export the report. Obtain approval before changing production from `current`. A verified regression may be proposed for suppression; unrelated CI failures do not qualify. Restore eligibility after a fresh production verification and review.
