---
tool: text-to-speech-reader
name: "Text-to-Speech Studio"
classification: utility
subject: "Study & Teaching"
route: /utilities/text-to-speech-reader
priority: flagship-candidate
review_status: implementation-in-progress
last_substantive_review: 2026-12-07
---

# Text-to-Speech Studio

## External references

- [MDN: SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) — browser API reference for available voices and direct playback.
- [NaturalReader feature overview](https://help.naturalreaders.com/en/articles/8823808-what-features-are-available-in-naturalreader-ai-text-to-speech-personal-version) — text editing, voice selection, follow-along listening, and export interaction references.
- [ElevenLabs Studio overview](https://elevenlabs.io/docs/help-center/product/studio/studio/what-is-studio) — voice/model settings, playback, and export interaction references.

## Existing capability audit

- Flashcards uses browser `speechSynthesis` for card playback; keep it as a direct-play option.
- The Lecture Player retains synchronized lesson narration, captions, and scene transitions. This studio is not a parallel lecture player.
- The shared browser-local `speechService` exposes Kokoro model/voice metadata, explicit backend and precision settings, load/unload, generation, measured audio duration, progress, and diagnostics.
- Kokoro `RawAudio.toBlob()` produces mono 24 kHz IEEE float PCM WAV. The export helper validates format headers and assembles a new WAV container from audio sample payloads instead of concatenating whole WAV files.

## Product scope

Generate long-form speech locally. The current studio includes a substantial text editor, word/character counts, estimated duration, opt-in draft persistence, the implemented Kokoro model and its 28 English voices, on-demand voice previews, separate synthesis and playback speed, advanced backend/precision selection, model download/initialization progress, sentence-aware generation chunks, progressive playback, cancellation/retry, and full-passage WAV export.

Speed reading, reading ruler, and device speech playback remain available under secondary Reading Aids.

## Constraints and verified limitations

- Model downloads, WebGPU support, quality, and generation speed depend on the browser, device, available memory, and network.
- Automatic inference reports unsupported WebGPU conditions; it does not silently substitute device speech. WASM is explicitly selectable but may generate slower than playback.
- Draft saving is off by default. Generated audio remains in browser memory and the bounded local audio cache.
- Kokoro currently reports measured waveform duration only. It does not provide native progressive streaming, word alignment, or sentence timing through this adapter.
- WAV export is supported. MP3 export has not been implemented because no encoder was integrated in this batch.
- Voice quality and sustained multi-minute studio generation have not yet received human listening and long-run verification. Do not publish quality tiers before evaluation.
- Keep lecture playback in the unified Lecture Player; do not upload user text or imply cloud synchronization.

## Acceptance checklist

- [x] Verify actual Kokoro generation and a Bella voice preview in Chrome on Apple Silicon/WebGPU.
- [ ] Verify previews for multiple voices.
- [x] Verify progressive two-segment generation, audio playback/pause, warm model reuse, and WAV download.
- [ ] Verify seeking, playback rate, cancellation, retry, explicit WASM, and unsupported WebGPU errors.
- [x] Validate an exported multi-segment WAV container, sample rate, channels, encoding, data length, and duration.
- [ ] Validate downloaded WAV browser playback and long-form export integrity.
- [ ] Inspect standalone and Quick Tools layouts at desktop/mobile widths and light/dark themes.
- [ ] Compare the same passage and settings in the isolated benchmark, this studio, and Lecture Player; record sustained throughput, queue time, audio preparation, UI responsiveness, and measurable memory.
- [ ] Verify model unload releases worker resources without losing completed audio.

## Improvement history

2026-12-07: replaced the reader’s primary browser-only speech path with the shared Kokoro service while retaining device speech as a separate reading aid. The public utility route and registry ID remain stable. Typecheck, focused chunking/WAV/service tests (9 tests), metadata coverage (76 tools), and production build pass. The build retains a warning from `kokoro-js` about direct `import.meta` access in the existing worker import chain.

Integrated browser sample (Chrome, Apple Silicon, WebGPU fp32): cold model load 10.21 s; an initial 15.1 s generated audio sample took 5.87 s (RTF 0.390). A warm two-chunk sample reported 3.73 s for its last segment (RTF 0.168) and assembled to 47.425 s / 4.55 MB. The WAV is RIFF/WAVE IEEE float, mono, 24 kHz. A 7 s Bella preview generated in 1.56 s (RTF 0.217). Two-chunk progressive readiness, sentence display, playback/pause, seek, timeline advancement, and download were observed in the integrated UI.

Sustained integrated run: a cache-resistant 959-word fixture produced 7:21 of audio over 21 segments. During active monitoring, 21/21 segments completed with WebGPU still active and no fallback; per-segment RTF samples were 0.161–0.189, with the final segment at 1.66 s / RTF 0.165. The app had enough generated audio to seek to 0:10 and play with continuous timeline movement and synchronized sentence display. Runtime diagnostics accumulate generation and cache metrics across the page session, so these per-segment numbers should not be presented as a precisely timed aggregate. Duplicate-text cache replay was also observed and excluded from claims about fresh inference. This does not measure peak memory or prove uninterrupted playback for the full 7:21.

Remaining verification: measurable memory, the same-passage Lecture Player comparison, the complete settings/error/cancellation matrix, WASM fallback, downloaded-file playback, multiple-voice listening, voice-quality review, and light-theme/Quick Tools rendering. Do not mark this tool production-accepted until these are exercised; retain the browser narration alternative and report that runtime/browser/device differences can affect results.
