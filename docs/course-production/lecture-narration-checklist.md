# Lecture narration and synchronization checklist

Persistent implementation record for the [unified lecture playback contract](../architecture/unified-lecture-playback.md). Keep the existing Lecture Player as the sole learner playback controller.

## Current runtime architecture and measured browser performance

- [x] Extract the existing Kokoro worker behind a shared browser-local speech service. The registry exposes the implemented Kokoro model and its supported voices/backends; generated audio reports measured duration without claiming streaming or word/sentence alignment. Device speech remains playback-only. The Lecture Player and development benchmark use this service API.
- [x] Kokoro-82M runs in a dedicated browser worker. No learner API credentials, hosted speech service, or permanent audio storage are required.
- [x] Automatic browser Kokoro selects WebGPU fp32 only when Chrome provides an adapter. Automatic mode now reports a clear error when WebGPU is unavailable or model initialization fails; it does not silently choose a WASM configuration measured slower than playback. WASM remains available to the development benchmark only.
- [x] Keep the worker/model warm across segments and slides. Loading starts only when the learner requests generated narration. The player buffers its opening audio before playback and adapts its seconds-based target to measured realtime factor and playback rate.
- [x] Sequential progression preserves useful upcoming jobs; explicit seeking reprioritizes the requested segment. Lookahead can prefetch across slide boundaries. Audio is handed to the player without waiting for best-effort browser cache writes/eviction. Cache is bounded at 180 entries / 64 MiB.
- [x] Use actual waveform duration for within-sentence progress. Sentence audio boundaries drive captions, native visual cues, and slide transitions; word alignment is not inferred. When generation falls behind, the playback clock buffers instead of switching voices. Device speech is an explicit recovery choice after an error.
- [x] Keep the authenticated OpenAI handler as optional authoring infrastructure. The learner player does not call it or depend on a hosted endpoint.
- [x] Apple Silicon Chrome backend comparison, one sample each, local dev route (results below). WebGPU fp32 is the only tested browser configuration that sustained faster-than-real-time generation.
- [x] Desktop integrated player sample: one uncached WebGPU fp32 segment produced 10.15 s of audio in 4.92 s (RTF 0.484), after 3.71 s queued; audio preparation was 261 ms. The page worker load was 21.72 s (19.50 s transfer, 2.22 s initialization), which is not a clean cold-cache measurement.
- [x] Cached integrated playback sample: timeline reached sentence 5; four observed sentence boundaries averaged 58 ms (88 ms max), seven audio-cache hits, three prefetched segments consumed, and zero seek cancellations. The diagnostics disclosure no longer bubbles into the player click-to-toggle handler.
- [x] Avoid a full slide-canvas React rerender on every audio timeupdate: update the timeline playhead directly and keep React updates for sentence/slide changes. This reduces an obvious source of work during native demos.
- [ ] Integrated player becomes unresponsive repeatedly around 25–35 seconds when it reaches uncached generation, including after the timeline rerender reduction. It has not completed the first slide reliably, so backend continuity across a lecture, cross-slide prefetch, and long-run stability remain unverified.
- [ ] Measure single-tab peak memory and growth. A host process sample reached about 1 GiB with four temporary test tabs open; this cannot be attributed to one lecture or used as its peak-memory result. Browser heap measurement is unavailable in this embedded browser.
- [ ] Complete an uninterrupted 10-minute narrated lecture including native tools/animations. Existing sample lecture is only about 5–6 minutes; browser control timed out during the attempt, so the 10-minute acceptance test remains open.
- [ ] Run sustained WebGPU playback across at least ten minutes; record interruptions, buffer duration, queue/cancel/duplicate counts, memory, and UI responsiveness. Existing measurements are short samples and cannot establish sustained throughput or thermal behavior.
- [ ] Benchmark WebGPU fp16 and WASM q4f16; inspect actual total GPU/WASM memory. The browser benchmark's `performance.memory` is JavaScript heap only, not model or GPU memory.
- [ ] Human listening and pronunciation review of `af_bella`; compare sentence, grouped-sentence, and paragraph delivery for prosody, startup time, and synchronization. Automated durations are not a substitute for listening.
- [ ] Verify seeking/replay, pause/resume, 0.75×–2× playback, slide transitions, generated captions and demonstrations, cache reuse/eviction, slow-device behavior, WebGPU loss, errors/retry, and explicit device-voice recovery.
- [ ] Verify mobile and desktop layouts, fresh/warm model caches, and supported browser behavior.

### Local Apple Silicon Chrome measurements

Measurements are from the dev-only benchmark route on this machine. They are individual samples, not averages or a sustained lecture test. First-run model download depends on cache state and network.

| Backend/configuration | Model load | Sample audio | Generation | RTF | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| WebGPU fp32 | cold: 119.60 s (117.75 s transfer, 1.85 s initialization) | 6.60 s | 1.07 s | 0.162 | Faster than playback |
| WebGPU fp32 | warm sample | 8.57 s | 1.28 s | 0.149 | Faster than playback |
| WASM q8 | warm: 4.78 s (2.78 s transfer, 2.00 s initialization) | 12.63 s | 32.15 s | 2.547 | Too slow for continuous playback |
| WASM q4 | cold: 114.53 s (114.01 s transfer, 0.52 s initialization) | 12.30 s | 23.48 s | 1.909 | Too slow for continuous playback |

The observed WebGPU timings support preferring WebGPU on this Apple Silicon Chrome setup. The two WASM samples justify disabling silent WASM fallback in automatic mode, but do not represent every device. The q8/q4 model sample's JS heap was 73/97 MiB; these numbers omit GPU/ONNX native allocations and are not total memory measurements. Audio quality has not yet received human review.

Integrated and isolated RTF differ: the isolated warm WebGPU sample was 0.149, while the first integrated uncached segment was 0.484 plus 3.71 s of queue wait. That segment is still faster than playback at 1×, but the repeated page stalls prevent concluding that the complete player is reliable. The 21.72 s integrated worker initialization's browser-cache state was not independently established; use the 119.60 s isolated run as the available cold-download sample. No uninterrupted multi-slide run has established whether the discrepancy persists after warm-up.

## Source and cost comparison

| Source | Current evidence | Cost and limits |
| --- | --- | --- |
| Browser `speechSynthesis` | Already available as fallback; voices and timing vary by OS/browser. | No Lycium inference charge or model download. Word-boundary events vary by browser. |
| Browser Kokoro ONNX | `kokoro-js` 1.2.1 in a worker. On this Apple Silicon Chrome run, WebGPU fp32 measured RTF 0.149–0.162; WASM q8/q4 measured 2.547/1.909. | No per-request inference cost or Lycium inference hosting. fp32 cold transfer took 117.75 s in this run; users need a fast connection and sufficient device memory. Browser/device compatibility varies. |
| Local hosted Kokoro | Existing Python/MPS comparison samples are checked in under [`narration-evaluation`](narration-evaluation/README.md). | No external inference cost on the local machine; requires the producer to run a Python environment and model weights. Not a learner-side production endpoint. |
| Hosted Kokoro | DeepInfra currently lists $0.99 per 1M input characters and exposes streaming and a timestamp option. Replicate lists about $0.00082 per request on T4, with typical requests completing in about 4 seconds; actual cost depends on request size. | Usage charges recur with playback; anonymous learners would need a server-side credential proxy or each learner would need their own key. No service was provisioned. Timestamp precision, long-form streaming, and latency still need direct tests. [DeepInfra Kokoro pricing and API](https://deepinfra.com/hexgrad/Kokoro-82M), [Replicate Kokoro runtime and pricing](https://replicate.com/jaaari/kokoro-82m) |
| OpenAI TTS | Existing authenticated API route can generate audio; it is not used by the learner player. | Paid, usage-based inference and requires a backend secret. The current model page lists $0.60 per 1M input text tokens and $12 per 1M output audio tokens; real lecture cost depends on metered token use. `gpt-4o-mini-tts` is scheduled to shut down 2027-01-06, so it is not a production choice. [OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-4o-mini-tts), [deprecation notice](https://developers.openai.com/api/docs/deprecations) |
| Published audio | Future optional source; no assets are currently attached to immutable lecture revisions. | No inference charge at playback; object storage and bandwidth quotas/charges apply. Supabase library buckets are PDF/EPUB/image-only and remain unchanged. |

## Benchmark lecture and synchronization

- [x] Keep [Average Atomic Mass, revision 2](../../apps/lycium-web/public/educational-artifacts/chemistry-average-atomic-mass-v1/2.json) as the representative 13-scene chemistry lecture. It has 13 slide scripts, isotope abundance calculations, captions from canonical script text, and a Periodic Table demonstration.
- [ ] In browser playback, verify sentence captions and native scenes change at generated clip boundaries; verify seek backward/forward, pause/resume, speed, volume, and slide transition.
- [x] In the dev-only local Chrome benchmark, verify generated audio can be played and inspect its measured duration and backend diagnostics. This does not satisfy the full lecture playback acceptance check.
- [ ] Complete an integrated Chromium run beyond 30 seconds and through the first slide transition. The tab became unresponsive as cached audio ran out and the player reached model generation; cross-slide buffer consumption was not reached.
- [ ] Complete the 10-minute local Chrome lecture run. Browser automation timed out, so no claim is made about continuous playback, visual synchronization, or ten-minute stability.
- [ ] Verify actual player rendering at desktop and mobile sizes with both cold and warm model caches.
- [ ] Listen to the generated lecture and review chemical names, isotope notation, units, decimal values, equations, pauses, and spoken-vs-caption wording. Record human review separately from automated tests.
- [ ] Test model download failure, inference failure, unavailable audio playback, cache eviction, rapid seeks, and reduced-motion/accessibility behavior.
- [ ] Compare a fully narrated lecture against a video rendering of the same scenes when narration quality and synchronization have been reviewed.

## Model and provider references

- Kokoro model license: [Apache-2.0 model card](https://huggingface.co/hexgrad/Kokoro-82M).
- Browser package: [official Kokoro.js demo](https://github.com/hexgrad/kokoro/tree/main/kokoro.js/demo); [browser ONNX model card and file sizes](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/main/onnx).
- Browser execution support: [ONNX Runtime Web support matrix](https://onnxruntime.ai/docs/get-started/with-javascript/web.html).
- Supabase quotas: [bandwidth](https://supabase.com/docs/guides/storage/serving/bandwidth), [storage](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size), [upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
