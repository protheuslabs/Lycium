# TOOL-001 — AI Text-to-Speech

## Product identity

- **Classification:** studio (Speech Studio), with a compact Speech Reader utility.
- **Target users:** Students, independent learners, content creators, podcasters, musicians, and educators.
- **Primary use cases:** Natural local neural speech, voice selection, playback, and downloads.
- **Strategic function:** Acquisition + shared capability; no measured market or revenue claim.
- **Distribution potential:** High (hypothesis; not measured).
- **Lycium relationship:** Dedicated, public-facing workflow where useful; preserve local-first processing and connect to Lycium learning/creator workflows only through voluntary, useful handoffs.

## Existing implementation audit

- **Audit:** Registry (66 utilities, 10 Studios), route/static-param inventory, and installed web dependencies reviewed; related source modules searched by capability on 2026-12-07.
- **Related implementation:** Text-to-Speech Reader route, now Text-to-Speech Studio; shared browser-local `speechService`, Kokoro, browser `speechSynthesis`.
- **Disposition:** Expand the existing registered utility; do not add a competing TTS route or inference engine.
- **Reuse constraints:** Do not create duplicate registries, inference services, document stores, or utilities. Reuse existing contracts only where their semantics fit.
- **Current service architecture:** `docs/architecture/shared-speech-service.md` documents the actual browser worker and provider metadata. Only Kokoro is registered; Supertonic 3 is the next browser-model evaluation candidate. Speech Note's multi-engine catalog is a desktop/native pattern, not a browser runtime.

## External references

- **Reference candidates from the initiative:** ElevenLabs, Murf, PlayHT.
- **Current evidence:** Verified: ElevenLabs Studio currently documents paragraph/voice editing, timeline/caption panels, and MP3/WAV export; its output quality and available formats vary by plan. Free/Starter/Creator output is documented as 128 kbps MP3 or WAV derived from a 128 kbps source, while higher plans offer 16-bit/44.1 kHz WAV or 192 kbps MP3. [Official docs](https://elevenlabs.io/docs/eleven-creative/products/studio). Murf/PlayHT not rechecked.
- **Implementation research:** Source-level findings for Speech Note, Supertonic, VoiceStudio, Out Loud, LocalVoice Studio, Textusound, TTS Studio, Handy, and Vibe—including per-layer license status, browser fit, architecture paths and reuse decisions—are maintained in the linked Speech Studio metadata and shared-service architecture record.
- **Research rule:** Verify each vendor’s actual product, platform, privacy terms, licenses, and present free/paid limits before implementation. Features and quotas change; do not treat reference candidates or marketing claims as established facts.

## Technical prerequisites

- **Declared dependencies:** SVC-01, basic SVC-03.
- **Shared capability dependencies:** Establish or reuse only the SVC/TOOL dependencies named above. Their audit and sequencing are in the master roadmap.
- **Existing web dependencies:** React/Next.js and Lycium tool shell; repository-wide inventory is recorded in the master document. Add a media, OCR, model, or canvas package only after evaluating maintenance, compatibility, license, and bundle impact.
- **Hardware/storage/privacy:** Measure realistic file/model size, peak memory, browser support, and device limits with representative fixtures. Keep private inputs local by default; explicitly disclose any approved network transfer.
- **Hosting/cost:** No new paid service, recurring hosting, inference, or storage is authorized by this roadmap. Separate hosted workflows, costs, quotas, abuse prevention, and approval from local processing.
- **Licensing/security:** Review model/data/asset/code licenses and user data handling before adoption. For sensitive job, finance, contact, and document content, minimize storage and avoid telemetry of contents.

## Implementation strategy

References: ElevenLabs, Murf, PlayHT.

Prerequisites: SVC-01, basic SVC-03.

Current status (2026-12-08): promoted the existing shared browser-local Kokoro workflow to Speech Studio at `/tools/speech`, preserved the former URL as a static-compatible page, and added a short-passage Speech Reader in Quick Tools using the same service. Existing integrated Chrome/WebGPU evidence recorded a 10.21 s cold model load and generated 7:21 of audio across 21 segments without fallback; sampled segment RTFs were 0.161–0.189. Studio, compact Reader, and legacy routes now render at desktop/mobile widths in the light theme. Memory measurement, human listening, WASM coverage, dark theme/accessibility, generated WAV playback on the promoted page, and same-passage Lecture Player comparison remain open. Current maturity is M2 (independently useful), not competitive parity; see the dated assessment in `docs/tools/metadata/text-to-speech-reader.md`.

Implementation:

- Upgrade the existing reader rather than creating a competing tool.
- Expose available neural models and voices.
- Provide voice previews, synthesis settings, long-form generation, progressive playback, and cancellation.
- Support complete WAV and practical MP3 exports.
- Allow users to choose faster or slower configurations according to their needs.
- Display model download and initialization progress.
- Establish reliable performance benchmarks.

Initial release: Natural local neural speech, voice selection, playback, and downloads.

Future: Additional models, quality presets, multiple speakers, pronunciation customization, and subtitle export.

Acceptance: Real audible output, valid downloadable files, substantial multi-minute generation, and verified memory behavior.

## Product experience

- **Primary workflow:** Start from the smallest initial-release task; import or enter user-owned input, show truthful progress, allow cancel/retry when processing is asynchronous, expose preview/review, and provide a valid local output.
- **Controls:** Implement only controls required by the initial release above; put advanced processing and format options behind a clear secondary section.
- **States:** Define empty, unsupported input, loading, progress, cancellation, partial output, failure/retry, and success states before product code. Never fabricate timestamps, quality scores, or model capabilities.
- **Responsive/accessibility:** Verify keyboard and screen-reader flow, touch-sized controls, mobile file handling, light/dark themes, and desktop workspace behavior.
- **Persistence:** Use browser-local structured work only when it materially benefits repeat use; allow export/clear. Do not require login for local flows.

## Development phases

1. **Feasibility prototype:** Complete the current TTS Studio acceptance backlog (human listening, measured memory, WASM/device matrix, export integrity, and same-passage Lecture Player comparison) before adding another speech model.
2. **Independently useful initial release:** Implement the scoped initial release stated above after prerequisites and product capability/terms checks pass.
3. **Competitive improvements:** Use the “Future” items below after evidence from the initial release.
4. **Advanced:** Add shared capabilities only after a second real consumer justifies extraction; hosted or generative extensions require separate cost/security review.

## Verification

- **Deterministic:** Unit-test domain transformations, parsing, bounds, time math, file structure, and round-trips with fixed fixtures.
- **Integration:** Test actual shared service/library integration, worker lifecycle, cancellation, errors, persistence, and export/import.
- **Browser:** Test registered route and discovery integration when a product is actually implemented; inspect desktop/mobile and light/dark renders.
- **Output quality:** Use representative fixtures from the acceptance statement below; verify externally consumable output, not just UI state. Human review required for subjective audio/image/video/layout quality.
- **Performance/privacy:** Record cold/warm startup, throughput/latency, peak memory, file sizes, and network activity on named devices; test that local content is not transmitted without consent.
- **Product-specific acceptance:** Real audible output, valid downloadable files, substantial multi-minute generation, and verified memory behavior.

## Backlog management

- **Status:** Existing product; Speech Studio promoted and Speech Reader added, acceptance/research remain open.
- **Priority:** P1 — initial priority #1. Ranking is a provisional judgment from the user’s initial list, not measured demand.
- **Relative difficulty:** 3/5 (planning estimate, not a delivery commitment).
- **Dependencies:** SVC-01, basic SVC-03.
- **Blocking conditions:** Unverified external capabilities/licensing and the dependencies above; any recurring service or hosted workflow also requires explicit approval.
- **Next actionable task:** Inspect both new browser presentations, complete the core quality/error/accessibility review, human listening, measured memory, WASM/device matrix, export integrity, and same-passage Lecture Player comparison before adding another speech model.
- **Remaining research:** Current competitor feature/policy review; license and privacy review for selected code/models/assets; hardware/browser benchmark; product-specific user workflow validation.
- **History:** 2026-12-07 — backlog entry created from the Mini-SaaS initiative; no production route or functionality added in this planning batch.
