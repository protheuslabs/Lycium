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
