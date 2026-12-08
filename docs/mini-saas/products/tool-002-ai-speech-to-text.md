# TOOL-002 — AI Speech-to-Text

## Competitive maturity

- **Current maturity:** unassessed/proposed (M0 is not assigned until its scope and user journey are reviewed). Repository audit found video transcript inputs but no Lycium transcription engine, shared recognition service, or registered Speech-to-Text product.
- **Core references:** TurboScribe, Otter, and Descript are initiative candidates, not verified endorsements or feature-parity targets. Recheck current product scope, imports, export restrictions, pricing, privacy, and model/runtime licenses at primary sources when selecting an implementation.
- **Workflow and capability matrix:** no implemented Lycium transcription workflow exists to compare yet. The first bounded comparison should cover audio/video import, local/hosted processing choice, language handling, transcript editing, timestamp accuracy, synchronized seeking, and TXT/SRT/VTT/JSON export without claiming diarization or word timing unless measured.
- **Gaps and differentiation hypotheses:** no ASR service or UI; potential browser-local processing, no account requirement, portable exports, and explicit privacy controls are hypotheses to validate against real hardware and output quality.
- **Next maturity condition:** audit supported model/runtime licenses, download size, memory, browser support, cost and representative transcription quality, then demonstrate a complete import-to-export user journey before assigning M1.

## Product identity

- **Classification:** utility.
- **Target users:** Students, independent learners, content creators, podcasters, musicians, and educators.
- **Primary use cases:** Local file transcription with editable text and timestamped export.
- **Strategic function:** Acquisition + shared capability; no measured market or revenue claim.
- **Distribution potential:** High (hypothesis; not measured).
- **Lycium relationship:** Dedicated, public-facing workflow where useful; preserve local-first processing and connect to Lycium learning/creator workflows only through voluntary, useful handoffs.

## Existing implementation audit

- **Audit:** Registry (66 utilities, 10 Studios), route/static-param inventory, and installed web dependencies reviewed; related source modules searched by capability on 2026-12-07.
- **Related implementation:** No registered speech-to-text product or shared ASR runtime found in the audited web registry; audio/video playback exists. Transformers.js is not installed.
- **Disposition:** Establish SVC-02 through this product; evaluate Transformers.js/ONNX against Whisper-compatible alternatives before adding a dependency.
- **Reuse constraints:** Do not create duplicate registries, inference services, document stores, or utilities. Reuse existing contracts only where their semantics fit.

## External references

- **Reference candidates from the initiative:** TurboScribe, Otter, Descript.
- **Current evidence:** Technical feasibility evidence: Transformers.js documents in-browser ONNX inference, ASR, and Whisper pipelines with browser caching. This does not validate a model’s license, timestamp quality, or device speed. [Transformers.js overview](https://huggingface.co/docs/transformers.js/en/index), [ASR pipelines](https://huggingface.co/docs/transformers.js/pipelines). Competitor capability/pricing for TurboScribe, Otter, and Descript remains unverified.
- **Research rule:** Verify each vendor’s actual product, platform, privacy terms, licenses, and present free/paid limits before implementation. Features and quotas change; do not treat reference candidates or marketing claims as established facts.

## Technical prerequisites

- **Declared dependencies:** SVC-02, audio decoding from SVC-03.
- **Shared capability dependencies:** Establish or reuse only the SVC/TOOL dependencies named above. Their audit and sequencing are in the master roadmap.
- **Existing web dependencies:** React/Next.js and Lycium tool shell; repository-wide inventory is recorded in the master document. Add a media, OCR, model, or canvas package only after evaluating maintenance, compatibility, license, and bundle impact.
- **Hardware/storage/privacy:** Measure realistic file/model size, peak memory, browser support, and device limits with representative fixtures. Keep private inputs local by default; explicitly disclose any approved network transfer.
- **Hosting/cost:** No new paid service, recurring hosting, inference, or storage is authorized by this roadmap. Separate hosted workflows, costs, quotas, abuse prevention, and approval from local processing.
- **Licensing/security:** Review model/data/asset/code licenses and user data handling before adoption. For sensitive job, finance, contact, and document content, minimize storage and avoid telemetry of contents.

## Implementation strategy

References: TurboScribe, Otter, Descript.

Prerequisites: SVC-02, audio decoding from SVC-03.

Implementation:

- Import audio and video files.
- Decode or extract audio locally.
- Select appropriate speech recognition models.
- Transcribe progressively.
- Display editable transcripts with measured timestamps.
- Allow playback synchronized with transcript segments.
- Export TXT, JSON, SRT, and VTT.

Initial release: Local file transcription with editable text and timestamped export.

Future: Speaker diarization, microphone transcription, multilingual transcription, and translation.

Acceptance: Representative clean and noisy recordings, verified timestamps, accurate exports, cancellation, and sustained transcription.

## Product experience

- **Primary workflow:** Start from the smallest initial-release task; import or enter user-owned input, show truthful progress, allow cancel/retry when processing is asynchronous, expose preview/review, and provide a valid local output.
- **Controls:** Implement only controls required by the initial release above; put advanced processing and format options behind a clear secondary section.
- **States:** Define empty, unsupported input, loading, progress, cancellation, partial output, failure/retry, and success states before product code. Never fabricate timestamps, quality scores, or model capabilities.
- **Responsive/accessibility:** Verify keyboard and screen-reader flow, touch-sized controls, mobile file handling, light/dark themes, and desktop workspace behavior.
- **Persistence:** Use browser-local structured work only when it materially benefits repeat use; allow export/clear. Do not require login for local flows.

## Development phases

1. **Feasibility prototype:** Prototype one browser-local ASR path with representative clean/noisy audio; record model license, download/cold load, device support, throughput, measured timestamp quality, memory, and cancellation behavior.
2. **Independently useful initial release:** Implement the scoped initial release stated above after prerequisites and product capability/terms checks pass.
3. **Competitive improvements:** Use the “Future” items below after evidence from the initial release.
4. **Advanced:** Add shared capabilities only after a second real consumer justifies extraction; hosted or generative extensions require separate cost/security review.

## Verification

- **Deterministic:** Unit-test domain transformations, parsing, bounds, time math, file structure, and round-trips with fixed fixtures.
- **Integration:** Test actual shared service/library integration, worker lifecycle, cancellation, errors, persistence, and export/import.
- **Browser:** Test registered route and discovery integration when a product is actually implemented; inspect desktop/mobile and light/dark renders.
- **Output quality:** Use representative fixtures from the acceptance statement below; verify externally consumable output, not just UI state. Human review required for subjective audio/image/video/layout quality.
- **Performance/privacy:** Record cold/warm startup, throughput/latency, peak memory, file sizes, and network activity on named devices; test that local content is not transmitted without consent.
- **Product-specific acceptance:** Representative clean and noisy recordings, verified timestamps, accurate exports, cancellation, and sustained transcription.

## Backlog management

- **Status:** Audit complete; proposed; implementation not started.
- **Priority:** P1 — initial priority #2. Ranking is a provisional judgment from the user’s initial list, not measured demand.
- **Relative difficulty:** 4/5 (planning estimate, not a delivery commitment).
- **Dependencies:** SVC-02, audio decoding from SVC-03.
- **Blocking conditions:** Unverified external capabilities/licensing and the dependencies above; any recurring service or hosted workflow also requires explicit approval.
- **Next actionable task:** Prototype one browser-local ASR path with representative clean/noisy audio; record model license, download/cold load, device support, throughput, measured timestamp quality, memory, and cancellation behavior.
- **Remaining research:** Current competitor feature/policy review; license and privacy review for selected code/models/assets; hardware/browser benchmark; product-specific user workflow validation.
- **History:** 2026-12-07 — backlog entry created from the Mini-SaaS initiative; no production route or functionality added in this planning batch.
