---
tool: subtitle-editor
name: "Subtitle Editor"
classification: utility
subject: "General"
route: /utilities/subtitle-editor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Subtitle Editor

## External references

- [Adobe Premiere caption workflows](https://helpx.adobe.com/ie/premiere/desktop/add-text-images/insert-captions/auto-transcribe-video-using-speech-to-text.html) — **documentation reference, reviewed 2026-12-28.** workflow reference for reviewing timed captions and correcting transcripts.

- [Aegisub editing guide](https://aegisub.org/docs/latest/editing_subtitles) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Selecting a cue exposes text and timing fields; benchmark efficient keyboard editing. Previously reviewed 2026-12-15.
- [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/docs/overview.md) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Open, revise and save SubRip files; retain round-trip validation and explicit replacement prompts. Previously reviewed 2026-12-15.
- [Kapwing SRT Editor](https://www.kapwing.com/subtitles/editor/srt) — competitive/workflow; first-party description reviewed 2026-12-27 documents subtitle text and timecode changes with SRT download. Compare focused timing edits and clean, round-trip export without requiring video upload; no hands-on account workflow.

## Purpose and users

Create subtitle cues and export them as an SRT file.

## 2026-12-15 scoped refinement

Cue creation validates SRT timestamp syntax and requires an end time after the start; cues are displayed and exported in chronological order with reindexed cue numbers. Reworked the cue editor and timeline list for responsive, readable layouts.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## Follow-on editing and file workflow

- Registry ID: `subtitle-editor`; route: `/utilities/subtitle-editor`.
- Scope: local SubRip text and timing edits, not media playback, automatic captioning, or professional waveform timing.
- [Aegisub editing guide](https://aegisub.org/docs/latest/editing_subtitles) (workflow benchmark, reviewed 2026-12-15): choosing a cue from a list exposes fields for its text and timing; Lycium adopts that separation without the desktop media workflow.
- [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/docs/overview.md) (competitive/workflow benchmark, reviewed 2026-12-15): open, revise, and save SubRip as a local file; Lycium adds file round-trip while keeping file handling in the browser.

## Open-Source Implementations

- [Subtitle Edit, 78e654e](https://github.com/SubtitleEdit/subtitleedit/tree/78e654e43f00e28a5009eebd3593d2bd2818cbb9), reference-only. Reviewed the [MIT license](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/LICENSE) and [SubRip reader/writer](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/src/libse/SubtitleFormats/SubRip.cs). Reuse would require retaining copyright and license notices and reviewing dependency licenses; this pass imports, copies, or forks none. The desktop .NET runtime and broad format scope do not fit the small static browser utility. The local Transcription Studio has a timestamp writer but no parser/editor; this pass does not change it or introduce a parallel runtime.

## Improvement history

- 2026-12-15: Existing tool could add or delete demo rows but not edit them and had no import; the concurrent refinement already validated timestamp order. Added a real text/timing edit workflow and validated SRT import/export round-trip; malformed files and non-UTF-8 files leave existing cues intact. Coverage: deterministic model tests and the named browser fixture `e2e/subtitle-editor.spec.ts`. No rating assigned. Next: evaluate keyboard-driven editing and timing against local media; the editor does not autosave.
- 2026-12-18: Opening a second file previously only appended, unlike the single-document open/edit/save workflow documented by Subtitle Edit above. Added an explicit Replace choice alongside the existing append action. A malformed file or cancelled replacement leaves the existing cues and edit intact; confirmed replacement exports only the new file. Coverage: two-file regression in `e2e/subtitle-editor.spec.ts`. No new dependencies, upstream source reuse, telemetry, or rating change.
- 2026-12-18: The download previously excluded a newly typed, unsubmitted cue without warning. Download now waits for the cue to be saved or explicitly discarded, with an explanation beside the controls. Regression coverage checks both paths and the saved export bytes. No new dependency or rating.

## 2026-12-28 improvement pass

Existing references to subtitle workflow support explicit cue editing before export. Source reproduced timing-only draft treated as empty; editing another cue silently overwrote pending changes. Include timestamp changes in pending-state detection, disable switching cues or removing the active cue until saved/discarded. Existing local SRT model retained, no new dependency. Tests: dec28-text.spec.ts, existing subtitle-editor.spec.ts. Next: independent long-list and accessibility review; no rating change.
