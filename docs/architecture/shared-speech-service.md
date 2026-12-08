# Shared Speech Service

Reviewed: 2026-12-08

This document describes the existing browser-local synthesis service and its bounded model-evaluation queue. It is not a promise of multi-provider support: a model is selectable only after it has a working adapter, verified artifacts/terms, and measured browser behavior.

## Current implementation

- Public consumer API: `apps/lycium-web/src/runtime/speechService.ts`.
- Kokoro browser adapter, worker, cache and diagnostics: `apps/lycium-web/src/runtime/browserKokoroNarration.ts` and `apps/lycium-web/src/runtime/lectureNarration.worker.ts`.
- Current inference: Kokoro-82M via `kokoro-js`, browser worker, WebGPU or WASM. Apache-2.0 model/runtime metadata in code reflects current pinned assets only; recheck before changing revisions.
- `speechService` reports model, revision, voices, runtime/backend/precision compatibility, capabilities, licensing metadata, generation timing and measured audio duration. Consumers must not infer streaming, word alignment, sentence alignment, extra languages, or device compatibility that the model does not provide.
- `DEVICE_SPEECH_SYNTHESIS` is playback-only; it does not emit downloadable audio or reliable timing. It must remain an explicit fallback and must never replace a selected neural voice silently.
- Speech Studio, compact Speech Reader, and the unified Lecture Player use the same service. Studio buffering/authoring UX and lecture synchronization remain consumer responsibilities; do not introduce parallel inference workers or lecture-player controllers.

## Model provider boundary

The current one-model registry is intentionally small. Extend it only when implementing a second real, reviewed model. At that point use the existing `SpeechModel` metadata and a bounded adapter per provider for: model/revision, voice/language list, backend and precision, asset sizes, license, capabilities, initialization/generation/unload, audio output, timing, and diagnostics. Keep unsupported capabilities absent instead of filling them with Kokoro assumptions. Avoid a generic plugin system, multiple simultaneously resident large models, or a new hosted service.

Model downloads and browser caches are external network resources even when inference is local. Pin revisions; show download/loading progress; cap generated-audio cache; keep text and audio out of telemetry; distinguish model load, queue wait, inference, packaging and playback readiness; and allow cancellation/unload without discarding completed user audio.

## Research and evaluation backlog

Evaluated for research relevance on 2026-12-08, not yet benchmarked for Lycium. Complete artifact/voice/training-data review and controlled same-passage tests before registering any additional provider.

| Candidate | Browser/runtime evidence | License and asset status | Next action |
| --- | --- | --- | --- |
| Kokoro 82M (current) | `kokoro-js`, worker WebGPU/WASM, real Lycium measurements; warm Apple Silicon Chrome WebGPU segment RTF samples 0.161–0.189 in the prior 7:21 run. | Apache-2.0 code/model/voices per current registry; verify pinned model/phonemizer artifacts for each revision. | Keep selected voice quality. Finish Studio and Lecture Player acceptance; measure cold/warm, memory, fallback and long-run on representative devices. |
| Supertonic 3 | Upstream archived `web/` demo uses ONNX Runtime Web and documents browser WebGPU/WASM; actual Lycium integration untested. | App code MIT. Model has OpenRAIL-M use restrictions; separately verify model version, voice-style files, tokenizer/runtime and training assets. Upstream archived 2026-09-09. | Priority next browser-model candidate. Inspect archived pinned demo, hardware/asset size and exact model-card terms; benchmark pronunciation/prosody, startup, RTF and memory before any adapter. |
| Phonon 31M | Previously identified candidate; browser implementation/runtime and exact upstream revision still require primary-source revalidation. | UNVERIFIED by this pass: code, weights, phonemizer, voice and dataset terms must be separately checked. | Keep queued after current integrated Kokoro experience; validate end-to-end browser support before comparing quality. |
| Pocket TTS | Known light local model candidate; native support in external projects does not prove a browser/WebGPU/WASM build. | Upstream model, voices and dependencies need revision-specific verification; do not transfer claims from third-party wrappers. | Research browser-compatible runtime, model download, total resident memory and voice terms; test audio before adding. |
| KittenTTS | A browser demo exists in third-party multi-model projects; exact current upstream/browser support is not yet validated in Lycium. | Licenses have changed across model generations; check the exact selected model card, phonemizer, voice and weights. | Evaluate only if it adds a meaningful CPU/memory/voice-quality option and fits browser constraints. |
| sherpa-onnx TTS/ASR | Runtime offers browser WASM paths for selected models; platform/model specific, not universal desktop-to-browser compatibility. | Runtime license and each model/voice asset are separate; validate the exact model list and included licenses. | Retain as a potential later STT/TTS runtime; establish a representative browser build and binary/model size before selection. |

## Implementation research references

Reviewed 2026-12-08; see the [Speech Studio product metadata](../tools/metadata/text-to-speech-reader.md) for path-level, reuse, browser, complexity and license notes.

- [Speech Note](https://github.com/mkiol/dsnote): native `src/*_engine.*` plus `config/models.json` demonstrates engine catalog and downloadable artifact metadata; MPL-2.0 application and mixed dependency/model terms; not browser-local.
- [Supertonic](https://github.com/supertone-oss-archive/supertonic/tree/main/web): direct ONNX Runtime Web implementation; MIT application, separately restricted OpenRAIL-M weights; archived.
- [LocalVoice Studio](https://github.com/Archetipo95/localvoice-studio) and [Textusound](https://github.com/mmacy/textusound): compare worker lifecycle, model caching, chunking, seek/player accessibility and local save flow. Textusound app is CC0 with separately Apache/OFL licensed runtime/model/fonts. LocalVoice app license requires a separate check before code reuse.
- [TTS Studio](https://github.com/opengptloop/tts-studio): Python/FastAPI provider/catalog implementation provides useful patterns for load/unload and model UI but runs on a host, not in the browser; application license is unverified and upstream assets vary.
- [Speech Note](https://github.com/mkiol/dsnote), [Handy](https://github.com/cjpais/Handy), and [Vibe](https://github.com/thewh1teagle/vibe): future STT research; desktop/native implementations are not drop-in browser ASR. Handy/Vibe application repositories are MIT, but engines and model assets retain separate terms.

## Required evaluation record

For each candidate, record: source URL and pinned revision; application/runtime/model/voice/training-data licenses separately; browser/platform support; total downloads and cache behavior; cold initialization; warm generation throughput and time-to-first-audio; peak and sustained memory; pronunciation/naturalness listening; cancellation/unload; generated-file validation; and a clear integrate/defer/reject decision. Do not advertise an unmeasured quality or performance preset.

The shared service adds no paid inference, recurring hosting, or permanent audio storage. Hosted providers remain opt-in authoring paths only where they already exist and are separately authorized.
