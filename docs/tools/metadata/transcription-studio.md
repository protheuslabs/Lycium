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
