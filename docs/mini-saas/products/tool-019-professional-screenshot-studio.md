# TOOL-019 — Professional Screenshot Studio

## Product identity

- **Classification:** studio.
- **Target users:** Content creators, designers, photographers, freelancers, and independent sellers.
- **Primary use cases:** Fast, attractive screenshot compositions.
- **Strategic function:** Acquisition; no measured market or revenue claim.
- **Distribution potential:** High (hypothesis; not measured).
- **Lycium relationship:** Dedicated, public-facing workflow where useful; preserve local-first processing and connect to Lycium learning/creator workflows only through voluntary, useful handoffs.

## Existing implementation audit

- **Audit:** Registry (66 utilities, 10 Studios), route/static-param inventory, and installed web dependencies reviewed; related source modules searched by capability on 2026-12-07.
- **Related implementation:** No screenshot/mockup product found in registry. Existing Blackboard/Slideshow renderers offer limited canvas primitives, not desktop capture or screenshot framing.
- **Disposition:** New standalone Studio; start with image import/paste and local export; inspect browser capture permissions before considering capture APIs.
- **Reuse constraints:** Do not create duplicate registries, inference services, document stores, or utilities. Reuse existing contracts only where their semantics fit.

## External references

- **Reference candidates from the initiative:** Xnapper, CleanShot X, Shots.
- **Current evidence:** Verified: Shots currently advertises device/browser mockups, screenshot styling, 3D perspective, layouts, image/video paste, and on-device background removal. Current plan/limits and export restrictions were not verified. [Official feature overview](https://shots.playbookmedia.io/features), [product](https://shots.so/). Xnapper/CleanShot X not rechecked.
- **Research rule:** Verify each vendor’s actual product, platform, privacy terms, licenses, and present free/paid limits before implementation. Features and quotas change; do not treat reference candidates or marketing claims as established facts.

## Technical prerequisites

- **Declared dependencies:** Basic SVC-04 and SVC-08.
- **Shared capability dependencies:** Establish or reuse only the SVC/TOOL dependencies named above. Their audit and sequencing are in the master roadmap.
- **Existing web dependencies:** React/Next.js and Lycium tool shell; repository-wide inventory is recorded in the master document. Add a media, OCR, model, or canvas package only after evaluating maintenance, compatibility, license, and bundle impact.
- **Hardware/storage/privacy:** Measure realistic file/model size, peak memory, browser support, and device limits with representative fixtures. Keep private inputs local by default; explicitly disclose any approved network transfer.
- **Hosting/cost:** No new paid service, recurring hosting, inference, or storage is authorized by this roadmap. Separate hosted workflows, costs, quotas, abuse prevention, and approval from local processing.
- **Licensing/security:** Review model/data/asset/code licenses and user data handling before adoption. For sensitive job, finance, contact, and document content, minimize storage and avoid telemetry of contents.

## Implementation strategy

References: Xnapper, CleanShot X, Shots.

Prerequisites: Basic SVC-04 and SVC-08.

Implementation:

- Import or paste screenshots.
- Automatically center and frame screenshots.
- Provide gradients, backgrounds, padding, rounded corners, and shadows.
- Offer annotations, arrows, text, and privacy redaction.
- Export polished images.

Initial release: Fast, attractive screenshot compositions.

Future: Browser-frame presets, reusable brand settings, batch processing, and direct capture.

Acceptance: High-resolution output, accurate redaction, and simple interaction.

This is a candidate for relatively early implementation because it requires limited neural infrastructure.

## Product experience

- **Primary workflow:** Start from the smallest initial-release task; import or enter user-owned input, show truthful progress, allow cancel/retry when processing is asynchronous, expose preview/review, and provide a valid local output.
- **Controls:** Implement only controls required by the initial release above; put advanced processing and format options behind a clear secondary section.
- **States:** Define empty, unsupported input, loading, progress, cancellation, partial output, failure/retry, and success states before product code. Never fabricate timestamps, quality scores, or model capabilities.
- **Responsive/accessibility:** Verify keyboard and screen-reader flow, touch-sized controls, mobile file handling, light/dark themes, and desktop workspace behavior.
- **Persistence:** Use browser-local structured work only when it materially benefits repeat use; allow export/clear. Do not require login for local flows.

## Development phases

1. **Feasibility prototype:** Define a screenshot-to-export interaction prototype and compare capture/import, background/frames, and local export in Shots/Xnapper/CleanShot X; verify each current platform and free-tier capability.
2. **Independently useful initial release:** Implement the scoped initial release stated above after prerequisites and product capability/terms checks pass.
3. **Competitive improvements:** Use the “Future” items below after evidence from the initial release.
4. **Advanced:** Add shared capabilities only after a second real consumer justifies extraction; hosted or generative extensions require separate cost/security review.

## Verification

- **Deterministic:** Unit-test domain transformations, parsing, bounds, time math, file structure, and round-trips with fixed fixtures.
- **Integration:** Test actual shared service/library integration, worker lifecycle, cancellation, errors, persistence, and export/import.
- **Browser:** Test registered route and discovery integration when a product is actually implemented; inspect desktop/mobile and light/dark renders.
- **Output quality:** Use representative fixtures from the acceptance statement below; verify externally consumable output, not just UI state. Human review required for subjective audio/image/video/layout quality.
- **Performance/privacy:** Record cold/warm startup, throughput/latency, peak memory, file sizes, and network activity on named devices; test that local content is not transmitted without consent.
- **Product-specific acceptance:** High-resolution output, accurate redaction, and simple interaction.

## Backlog management

- **Status:** Audit complete; proposed; implementation not started.
- **Priority:** P1 — initial priority #4. Ranking is a provisional judgment from the user’s initial list, not measured demand.
- **Relative difficulty:** 2/5 (planning estimate, not a delivery commitment).
- **Dependencies:** Basic SVC-04 and SVC-08.
- **Blocking conditions:** Unverified external capabilities/licensing and the dependencies above; any recurring service or hosted workflow also requires explicit approval.
- **Next actionable task:** Define a screenshot-to-export interaction prototype and compare capture/import, background/frames, and local export in Shots/Xnapper/CleanShot X; verify each current platform and free-tier capability.
- **Remaining research:** Current competitor feature/policy review; license and privacy review for selected code/models/assets; hardware/browser benchmark; product-specific user workflow validation.
- **History:** 2026-12-07 — backlog entry created from the Mini-SaaS initiative; no production route or functionality added in this planning batch.
