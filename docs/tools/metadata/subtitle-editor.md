# Subtitle Editor

- Registry ID: `subtitle-editor`; route: `/utilities/subtitle-editor`.
- Scope: local SubRip text and timing edits, not media playback, automatic captioning, or professional waveform timing.
- [Aegisub editing guide](https://aegisub.org/docs/latest/editing_subtitles) (workflow benchmark, reviewed 2026-12-15): choosing a cue from a list exposes fields for its text and timing; Lycium adopts that separation without the desktop media workflow.
- [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/docs/overview.md) (competitive/workflow benchmark, reviewed 2026-12-15): open, revise, and save SubRip as a local file; Lycium adds file round-trip while keeping file handling in the browser.

## Open-Source Implementations

- [Subtitle Edit, 78e654e](https://github.com/SubtitleEdit/subtitleedit/tree/78e654e43f00e28a5009eebd3593d2bd2818cbb9), reference-only. Reviewed the [MIT license](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/LICENSE) and [SubRip reader/writer](https://github.com/SubtitleEdit/subtitleedit/blob/78e654e43f00e28a5009eebd3593d2bd2818cbb9/src/libse/SubtitleFormats/SubRip.cs). Reuse would require retaining copyright and license notices and reviewing dependency licenses; this pass imports, copies, or forks none. The desktop .NET runtime and broad format scope do not fit the small static browser utility. The local Transcription Studio has a timestamp writer but no parser/editor; this pass does not change it or introduce a parallel runtime.

## Improvement history

- 2026-12-15: Existing tool could add or delete demo rows but not edit them and could emit malformed timecodes. Added a real text/timing edit workflow and validated SRT import/export round-trip; bad files leave existing cues intact. Coverage: deterministic model tests and the named browser fixture `e2e/subtitle-editor.spec.ts`. No rating assigned. Next: evaluate keyboard-driven editing and timing against local media; the editor does not autosave.
