---
tool: transcription-studio
name: "Transcription Studio"
classification: studio
subject: "Audio"
route: /tools/transcribe
priority: flagship-candidate
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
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
