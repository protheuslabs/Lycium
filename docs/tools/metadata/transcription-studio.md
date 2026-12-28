---
tool: transcription-studio
name: "Transcription Studio"
classification: studio
subject: "Audio"
route: /tools/transcribe
priority: flagship-candidate
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
maturity: unassessed
---

# Transcription Studio

## Purpose and users

Enables students and educators to transcribe recorded lectures and voice notes locally in the browser using Whisper ONNX (`@huggingface/transformers`), with `.txt` and `.srt` export.

## External references

- [Transformers.js Automatic Speech Recognition](https://huggingface.co/docs/transformers.js/pipelines) — Client-side Whisper ONNX pipeline with WebGPU/WASM execution and timestamps.

- [Otter](https://help.otter.ai/hc/en-us/articles/5093228433687-Conversation-Page-Overview) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Conversation view organizes transcripts and speaker information; benchmark visible playback position and transcript navigation, not hosted meeting capture.
- [Descript](https://help.descript.com/script-editing/automatic-transcription) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Imported files become editable transcripts and can be retranscribed with chosen language; benchmark clear language selection and preserving manual edits before reruns.
- [MacWhisper](https://www.macwhisper.com/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Local transcription, transcript search, corrections and structured/subtitle exports; evaluate explicit offline-state indication and editable segment export.
- [Adobe Premiere Speech to Text](https://helpx.adobe.com/ie/premiere/desktop/add-text-images/insert-captions/auto-transcribe-video-using-speech-to-text.html) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Automatic video transcripts feed caption editing; benchmark segment timing and handoff into Lycium Subtitle Editor without claiming video timeline support.

- [Sonix transcript exports](https://help.sonix.ai/en/articles/1978923-how-do-i-export-a-transcript) — competitive/workflow, researchers and content editors; export chosen formats from transcript edit view, with optional timestamps. Benchmark format choice and a preview of what will actually be exported; avoid hosted upload/speaker claims.
- [Trint playback](https://info.trint.com/knowledge/how-do-i-playback-my-transcript-trint-help-center) and [editor guide](https://info.trint.com/knowledge/trint-editor-trint-help-center) — competitive/interaction, media editors; click text or waveform to jump audio, auto-pause during correction, and search/replace and markers in the reader. Benchmark synchronized local playback, segment navigation and mobile editing; team collaboration is out of scope.
- [W3C WebVTT format](https://www.w3.org/TR/webvtt1/) — technical standard (May 2026 candidate recommendation draft); timed cues for browser media tracks and captions. Evaluate an optional VTT export and cue-format validation with shared Subtitle Editor primitives; this is not a product or adoption claim.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Built on shared `SVC-03` (`audioProcessing.ts`) and `SVC-02` (`asrService.ts` + `asr.worker.ts`).

## Existing test coverage

- `apps/lycium-web/src/runtime/audioProcessing.test.ts`

## Next review

Benchmark real lecture recordings across Chrome, Safari, and Firefox and wire `SVC-09` handoff to `Notebook` and `Flashcards`.


## 2026-12-17 portfolio consolidation

Added searchable, editable timestamped segments and notebook/flashcard file exports.

## 2026-12-27 workflow pass

- Correct canceled status during both decode and ASR; keep completed segments, prevent edits while active from being overwritten, reset old filters on a new transcription, and bound fallback segment time to decoded duration. Reselecting the same file retries.
- Serial microphone permission request; stop capture and suppress callbacks on unmount, including delayed permission resolution; stop tracks on construction failure. Disable competing upload/unload actions during capture.
- First-party workflow references reviewed: [Adobe Premiere individual source transcription](https://helpx.adobe.com/in/premiere/desktop/edit-projects/edit-video-using-text-based-editing/transcribe-individual-source-files.html) shows source-specific setup and completion; [Adobe transcript editing](https://helpx.adobe.com/premiere/desktop/edit-projects/edit-video-using-text-based-editing/edit-transcripts-using-text-based-editing.html) shows correction and export. No hands-on competitor test. Existing SVC-02 and SVC-03 retained; no new implementation dependency.
- E2E uses delayed synthetic browser decode to confirm cancellation, not real speech recognition/microphone.


## Open-Source Implementations

- **Reference-only, complete inference alternative:** [OpenAI Whisper v20240930 at 25639fc17ddc013d56c594bfbf7644f2185fad84](https://github.com/openai/whisper/tree/25639fc17ddc013d56c594bfbf7644f2185fad84), [MIT LICENSE](https://github.com/openai/whisper/blob/25639fc17ddc013d56c594bfbf7644f2185fad84/LICENSE). Reviewed [whisper/transcribe.py](https://github.com/openai/whisper/blob/25639fc17ddc013d56c594bfbf7644f2185fad84/whisper/transcribe.py) for language/transcription options, timing and decoding, and [tests/test_transcribe.py](https://github.com/openai/whisper/blob/25639fc17ddc013d56c594bfbf7644f2185fad84/tests/test_transcribe.py), which exercises actual inference across model variants. The Python/Torch implementation is not a browser-local substitute for SVC-02 and SVC-03. Retain existing ONNX runtime; use upstream as a behavioral reference for deterministic timestamp fixtures and evaluation protocol, not copy Python routines or host recordings. Commercial redistribution of MIT-covered source requires license/copyright retention; separately verify actual checkpoint revision/model-card rights, runtime and transitive dependency licenses, compatibility, security and artifact sizes before any new integration. No new code, weights, dependencies, source reuse or fork. For future model/runtime changes review release/security history against the existing lock and approved model metadata; any reusable segment parser or timed-text primitive belongs in shared catalog rather than a private studio copy.

## Comparative workflow review (2026-12-28)

First-party docs and upstream source only; Lycium source snapshot `26d690e`, `TranscriptionStudio.tsx`, `TranscriptionStudioWorkspace.tsx`, SVC-02 `runtime/asrService.ts` + worker, SVC-03 `runtime/audioProcessing.ts`, existing audio processing tests. No real audio, mic, cross-browser codec, comparative WER, offline or device performance verification performed here; no maturity promotion.

| Workflow | Benchmark | Lycium source / evidence gap |
|---|---|---|
| Import/capture → transcript | Transformers.js / MacWhisper / Descript: model processing and control | Local file, microphone, model/backend selection, progress/cancel present; prior synthetic cancellation test is not real ASR or recording correctness evidence. |
| Review transcript against recording | Otter / Trint: time-linked playback and correction | Editable searchable segments with displayed start timestamps; no source audio player in the studio UI, no language selector or speaker review in source. |
| Recover corrections and rerun | Descript / Trint: explicit correction workflow | In-memory segment state; no persisted transcript project in this component. Test intentional replacement and save/recovery before claiming reliable long-lecture editing. |
| Produce usable study/caption artifact | Sonix / Adobe Premiere: transcript and timed exports | TXT/SRT, notebook and flashcard JSON downloads exist; no VTT or typed SVC-09 handoff in this component. Check exported timing validity and direct import into consumers. |

Ranked next passes (not implemented):

1. **P1 — genuine speech and privacy verification:** with a small authorized synthetic speech fixture and manually transcribed reference, run actual WebGPU/WASM as available; record selected model/backend, timing, memory proxy and WER, verify no unexpected audio upload and distinguish model download from inference. Repeat short recording permission/cancel and one longer clip in Chrome/Safari/Firefox where supported, explicitly record unsupported backend or codec. Do not advertise accuracy or offline readiness without evidence.
2. **P1 — synchronized review and recovery:** provide local audio playback/seek from segment timestamp, current-segment indication, pause when requested while editing, and a saved transcript/project export or recoverable draft. Test correcting a middle segment, seeking to the matching recording range, filtering and clearing search, reloading, canceling a rerun without losing verified edits; revoke replaced audio URLs and explain device-local persistence/clear.
3. **P2 — useful timed output:** validate blank/overlapping/out-of-range segment timing and TXT/SRT output; reuse the existing Subtitle Editor timed-text model for an optional VTT route. Round trip a three-segment fixture with accents and millisecond boundaries into Subtitle Editor. Don't imply caption editing, diarization or video timeline parity merely because export exists.
4. **P2 — educational handoff:** reuse documented SVC-09 typed artifact envelopes for Notebook and Flashcards (currently file export only), include source timestamps/provenance, and require user-selected excerpts before deck creation. A browser acceptance test should import the artifact, preserve selected text and timestamps, and avoid repeated or empty cards. Evaluate mobile line wrapping and keyboard focus throughout.
