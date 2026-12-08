# TOOL-050 — AI Interior and Room Designer

## Product identity

- **Classification:** studio.
- **Target users:** Students, young professionals, freelancers, and aspiring entrepreneurs.
- **Primary use cases:** Useful visual room planning and furniture layout.
- **Strategic function:** Retention / workflow expansion; no measured market or revenue claim.
- **Distribution potential:** Medium (hypothesis; not measured).
- **Lycium relationship:** Dedicated, public-facing workflow where useful; preserve local-first processing and connect to Lycium learning/creator workflows only through voluntary, useful handoffs.

## Existing implementation audit

- **Audit:** Registry (66 utilities, 10 Studios), route/static-param inventory, and installed web dependencies reviewed; related source modules searched by capability on 2026-12-07.
- **Related implementation:** Concept Map, Blackboard, Molecule Studio, and other interactive tools provide reusable canvas/geometry patterns; no room layout product exists.
- **Disposition:** New room-planning Studio; begin with dimensioned 2D layouts and licensed assets, defer generative imagery/3D.
- **Reuse constraints:** Do not create duplicate registries, inference services, document stores, or utilities. Reuse existing contracts only where their semantics fit.

## External references

- **Reference candidates from the initiative:** Planner 5D, RoomGPT, Homestyler.
- **Current evidence:** Status: UNVERIFIED. The reference names below are candidate products carried from the user’s proposal, not a current capability, pricing, or licensing audit. Verify official product pages and terms before relying on any feature or free-tier claim.
- **Research rule:** Verify each vendor’s actual product, platform, privacy terms, licenses, and present free/paid limits before implementation. Features and quotas change; do not treat reference candidates or marketing claims as established facts.

## Technical prerequisites

- **Declared dependencies:** SVC-08, SVC-04; optional 3D graphics and image generation capabilities.
- **Shared capability dependencies:** Establish or reuse only the SVC/TOOL dependencies named above. Their audit and sequencing are in the master roadmap.
- **Existing web dependencies:** React/Next.js and Lycium tool shell; repository-wide inventory is recorded in the master document. Add a media, OCR, model, or canvas package only after evaluating maintenance, compatibility, license, and bundle impact.
- **Hardware/storage/privacy:** Measure realistic file/model size, peak memory, browser support, and device limits with representative fixtures. Keep private inputs local by default; explicitly disclose any approved network transfer.
- **Hosting/cost:** No new paid service, recurring hosting, inference, or storage is authorized by this roadmap. Separate hosted workflows, costs, quotas, abuse prevention, and approval from local processing.
- **Licensing/security:** Review model/data/asset/code licenses and user data handling before adoption. For sensitive job, finance, contact, and document content, minimize storage and avoid telemetry of contents.

## Implementation strategy

References: Planner 5D, RoomGPT, Homestyler.

Prerequisites: SVC-08, SVC-04; optional 3D graphics and image generation capabilities.

Implementation:

- Begin with a functional room layout editor.
- Support room dimensions, walls, furniture placement, and arrangement.
- Provide reusable furniture and room assets with appropriate licenses.
- Support layout preview and export.
- Research segmentation, depth estimation, and image generation for subsequent improvements.

Initial release: Useful visual room planning and furniture layout.

Future: 3D visualization, photo-based room reconstruction, style recommendations, and generative redesign.

Acceptance: Accurate dimensions, dependable editing, and visually useful layouts.

Do not claim generated visualizations accurately predict real-world dimensions, construction feasibility, or final appearance.

---

## Product experience

- **Primary workflow:** Start from the smallest initial-release task; import or enter user-owned input, show truthful progress, allow cancel/retry when processing is asynchronous, expose preview/review, and provide a valid local output.
- **Controls:** Implement only controls required by the initial release above; put advanced processing and format options behind a clear secondary section.
- **States:** Define empty, unsupported input, loading, progress, cancellation, partial output, failure/retry, and success states before product code. Never fabricate timestamps, quality scores, or model capabilities.
- **Responsive/accessibility:** Verify keyboard and screen-reader flow, touch-sized controls, mobile file handling, light/dark themes, and desktop workspace behavior.
- **Persistence:** Use browser-local structured work only when it materially benefits repeat use; allow export/clear. Do not require login for local flows.

## Development phases

1. **Feasibility prototype:** Review blockers for SVC-08, SVC-04; optional 3D graphics and image generation capabilities.; verify official reference features and licenses, then write a bounded feasibility prototype and acceptance fixtures before adding a route.
2. **Independently useful initial release:** Implement the scoped initial release stated above after prerequisites and product capability/terms checks pass.
3. **Competitive improvements:** Use the “Future” items below after evidence from the initial release.
4. **Advanced:** Add shared capabilities only after a second real consumer justifies extraction; hosted or generative extensions require separate cost/security review.

## Verification

- **Deterministic:** Unit-test domain transformations, parsing, bounds, time math, file structure, and round-trips with fixed fixtures.
- **Integration:** Test actual shared service/library integration, worker lifecycle, cancellation, errors, persistence, and export/import.
- **Browser:** Test registered route and discovery integration when a product is actually implemented; inspect desktop/mobile and light/dark renders.
- **Output quality:** Use representative fixtures from the acceptance statement below; verify externally consumable output, not just UI state. Human review required for subjective audio/image/video/layout quality.
- **Performance/privacy:** Record cold/warm startup, throughput/latency, peak memory, file sizes, and network activity on named devices; test that local content is not transmitted without consent.
- **Product-specific acceptance:** Accurate dimensions, dependable editing, and visually useful layouts.

## Backlog management

- **Status:** Audit complete; proposed; implementation not started.
- **Priority:** P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand.
- **Relative difficulty:** 5/5 (planning estimate, not a delivery commitment).
- **Dependencies:** SVC-08, SVC-04; optional 3D graphics and image generation capabilities.
- **Blocking conditions:** Unverified external capabilities/licensing and the dependencies above; any recurring service or hosted workflow also requires explicit approval.
- **Next actionable task:** Review blockers for SVC-08, SVC-04; optional 3D graphics and image generation capabilities.; verify official reference features and licenses, then write a bounded feasibility prototype and acceptance fixtures before adding a route.
- **Remaining research:** Current competitor feature/policy review; license and privacy review for selected code/models/assets; hardware/browser benchmark; product-specific user workflow validation.
- **History:** 2026-12-07 — backlog entry created from the Mini-SaaS initiative; no production route or functionality added in this planning batch.
