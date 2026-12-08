# Lecture narration and synchronization checklist

Persistent implementation record for the [unified lecture playback contract](../architecture/unified-lecture-playback.md). Keep the existing Lecture Player as the sole learner playback controller.

## Current runtime architecture

- [x] Runtime default: Kokoro-82M in a dedicated browser worker; no narration service or provider credential is required.
- [x] Load the model only after a learner requests narration. Use the quantized WASM path by default for predictable output and broad browser coverage; fallback to browser speech if inference or audio playback fails.
- [x] Buffer the requested sentence before playback, then adapt lookahead from measured generation speed and playback rate (2–8 segments). Cancel obsolete queued requests after a seek and reuse a browser-local cache capped at 180 segments and 64 MiB.
- [x] Use actual waveform duration for within-sentence progress. Sentence audio boundaries drive captions, native visual cues, and slide transitions; word alignment is not inferred.
- [x] Keep the authenticated OpenAI handler as optional authoring infrastructure. The learner player no longer calls the API or depends on a hosted endpoint.
- [ ] Benchmark browser model load, cold-start, per-sentence generation speed, memory, and browser compatibility on desktop and mobile.
- [ ] Verify uninterrupted play under deliberately slow generation. One desktop run reached a later sentence and buffered for more than 30 seconds before recovering. The adaptive buffer now measures inference time without model initialization, but a long playback run has not yet verified that correction.
- [x] Desktop Chrome smoke check: the local Kokoro WASM voice generated audio, the media clock advanced within a sentence, sentence text/captions progressed, and pause/resume worked. One later seek showed the buffering indicator. The model weights had already been fetched during a failed initialization, so this was not a cold-download benchmark.
- [ ] Complete human listening/pronunciation review of `af_bella` against the existing Kokoro voice samples. Do not treat the model card's voice grades as Lycium's listening review.
- [ ] Compare paragraph generation with sentence-level generation for prosody, pronunciation, and transitions.
- [ ] Consider WebGPU only after measured quality and load-size results. Current default WASM `q8` maps to the 92.4 MB quantized model; WebGPU fp32 is about 326 MB. ONNX Runtime lists WebGPU on desktop Chromium and Android Chromium, with WASM available on the listed browser families. WebGPU remains an optional experiment.
- [ ] Check actual output quality on representative hardware. The existing local Python Kokoro 0.9.4 MPS benchmark measured 0.058–0.068 real-time factor on this Apple Silicon host with 1.15 GiB peak process memory. Browser WASM real-time factor, generation latency, and memory have not yet been measured.

## Source and cost comparison

| Source | Current evidence | Cost and limits |
| --- | --- | --- |
| Browser `speechSynthesis` | Already available as fallback; voices and timing vary by OS/browser. | No Lycium inference charge or model download. Word-boundary events vary by browser. |
| Browser Kokoro ONNX | Implemented through `kokoro-js` 1.2.1 and Transformers.js in a worker. Official ONNX files include 92.4 MB quantized and 326 MB fp32 options. | No per-request inference cost or Lycium inference hosting. First-run model download and client memory/CPU are material; model download is cached where browser storage permits. |
| Local hosted Kokoro | Existing Python/MPS comparison samples are checked in under [`narration-evaluation`](narration-evaluation/README.md). | No external inference cost on the local machine; requires the producer to run a Python environment and model weights. Not a learner-side production endpoint. |
| Hosted Kokoro | DeepInfra currently lists $0.99 per 1M input characters and exposes streaming and a timestamp option. Replicate lists about $0.00082 per request on T4, with typical requests completing in about 4 seconds; actual cost depends on request size. | Usage charges recur with playback; anonymous learners would need a server-side credential proxy or each learner would need their own key. No service was provisioned. Timestamp precision, long-form streaming, and latency still need direct tests. [DeepInfra Kokoro pricing and API](https://deepinfra.com/hexgrad/Kokoro-82M), [Replicate Kokoro runtime and pricing](https://replicate.com/jaaari/kokoro-82m) |
| OpenAI TTS | Existing authenticated API route can generate audio; it is not used by the learner player. | Paid, usage-based inference and requires a backend secret. The current model page lists $0.60 per 1M input text tokens and $12 per 1M output audio tokens; real lecture cost depends on metered token use. `gpt-4o-mini-tts` is scheduled to shut down 2027-01-06, so it is not a production choice. [OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-4o-mini-tts), [deprecation notice](https://developers.openai.com/api/docs/deprecations) |
| Published audio | Future optional source; no assets are currently attached to immutable lecture revisions. | No inference charge at playback; object storage and bandwidth quotas/charges apply. Supabase library buckets are PDF/EPUB/image-only and remain unchanged. |

## Benchmark lecture and synchronization

- [x] Keep [Average Atomic Mass, revision 2](../../apps/lycium-web/public/educational-artifacts/chemistry-average-atomic-mass-v1/2.json) as the representative 13-scene chemistry lecture. It has 13 slide scripts, isotope abundance calculations, captions from canonical script text, and a Periodic Table demonstration.
- [ ] In browser playback, verify sentence captions and native scenes change at generated clip boundaries; verify seek backward/forward, pause/resume, speed, volume, and slide transition.
- [x] In local Chrome playback, verify generated audio, active sentence text/captions, continuously advancing media position, and pause/resume. A later sentence transition exposed a buffer wait exceeding 30 seconds; the inference metric was subsequently corrected, and the long-run playback check remains open.
- [ ] Verify actual player rendering at desktop and mobile sizes with both cold and warm model caches.
- [ ] Listen to the generated lecture and review chemical names, isotope notation, units, decimal values, equations, pauses, and spoken-vs-caption wording. Record human review separately from automated tests.
- [ ] Test model download failure, inference failure, unavailable audio playback, cache eviction, rapid seeks, and reduced-motion/accessibility behavior.
- [ ] Compare a fully narrated lecture against a video rendering of the same scenes when narration quality and synchronization have been reviewed.

## Model and provider references

- Kokoro model license: [Apache-2.0 model card](https://huggingface.co/hexgrad/Kokoro-82M).
- Browser package: [official Kokoro.js demo](https://github.com/hexgrad/kokoro/tree/main/kokoro.js/demo); [browser ONNX model card and file sizes](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/main/onnx).
- Browser execution support: [ONNX Runtime Web support matrix](https://onnxruntime.ai/docs/get-started/with-javascript/web.html).
- Supabase quotas: [bandwidth](https://supabase.com/docs/guides/storage/serving/bandwidth), [storage](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size), [upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
