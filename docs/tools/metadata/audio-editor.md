---
tool: audio-editor
name: "Audio Studio"
classification: utility
subject: "Audio"
route: /utilities/audio-editor
priority: expanded
review_status: implementation-and-rendered-review-complete-acoustic-review-pending
last_substantive_review: 2026-12-27
reference_minimum: 5
---

# Audio Studio

## Purpose and users

Import local audio, arrange non-destructive clips on multiple tracks, edit and mix them, record from a requested microphone, save projects in the browser, and export an actual rendered WAV. Audio and projects remain on the user's device; there is no upload service.

## Design reference review — 2026-12-12

- **Primary reference:** [Audacity feature overview](https://www.audacityteam.org/features/) and [basic editing guide](https://www.audacityteam.org/manual/getting-started/basic-audio-editing/). Official documentation describes waveform selection/editing, effects, and export patterns. This review did not conduct a hands-on Audacity workflow audit.
- **Multitrack references:** [Adobe Audition multitrack overview](https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html), [REAPER user guide](https://reaper.fm/userguide/ReaperUserGuide662e.pdf), [Soundtrap](https://www.soundtrap.com/), and [BandLab Studio getting started](https://help.bandlab.com/hc/en-us/articles/115002945153-Getting-Started-with-the-BandLab-Studio). They informed the compact project/transport bars, track headers, timeline-first layout, and distinct clip versus time selection; those products were not independently hands-on tested in this pass.
- **Focused waveform editors:** [TwistedWave Online](https://twistedwave.com/online) and [ocenaudio features](https://www.ocenaudio.com/en/features) were reviewed as references for direct waveform editing and approachable effects workflows, not as evidence that Lycium matches their feature sets.
- **Implementation reference:** [WaveSurfer.js](https://github.com/katspaugh/wavesurfer.js) is BSD-3-Clause and offers waveform display and region plugins. It was evaluated but not added: the app needs one serializable, non-destructive project model to govern clip trim, history, synchronized playback, and deterministic WAV export. Reusing a visualization widget as a second editing authority would complicate those operations; Lycium reuses its existing waveform-envelope algorithm and uses Canvas to draw timeline clips.
- **Browser primitives:** [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API), [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext), and [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) were evaluated. Playback uses `AudioContext`; microphone capture uses `getUserMedia`/`MediaRecorder` on explicit user action. WAV export uses a deterministic PCM renderer rather than requiring `OfflineAudioContext` or server-side processing.
- **Other candidates:** [Tone.js](https://github.com/Tonejs/Tone.js) (MIT) is useful for synthesis and musical scheduling but not needed for this file-editing workflow. [FFmpeg's licensing notice](https://ffmpeg.org/legal.html) makes build configuration material to redistribution obligations; [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) would also add a large WASM download and memory cost. Both are deferred while browser-native decode plus PCM WAV output meet the initial workflow. No new dependency was introduced.
- **Rendered review:** Desktop Chrome and Pixel 7 emulation both pass [`audio-studio.spec.ts`](../../../apps/lycium-web/e2e/audio-studio.spec.ts); screenshots were inspected. The deterministic Chromium microphone test also records and decodes into an editable clip. The production static export was served under the `/Lycium` base path in Chromium with no page errors or HTTP errors. Physical microphone devices, Safari, Firefox, and acoustic listening review remain unverified.

## Architecture and shared infrastructure

- Versioned, serializable project data and deterministic commands: [`audioStudioModel.ts`](../../../apps/lycium-web/src/runtime/audioStudioModel.ts). Clip time values are integer microseconds; conversion to sample frames uses explicit nearest-frame rounding.
- Browser decoding, decoded-source cache, synchronized Web Audio scheduling, gain/pan/filter chains, fades, reverse playback, and stereo peak metering: [`audioStudioAudioEngine.ts`](../../../apps/lycium-web/src/runtime/audioStudioAudioEngine.ts).
- PCM WAV export and selected-range rendering: [`audioStudioRender.ts`](../../../apps/lycium-web/src/runtime/audioStudioRender.ts).
- IndexedDB projects and original asset blobs, autosave/recovery, and portable ZIP backup: [`audioStudioStorage.ts`](../../../apps/lycium-web/src/runtime/audioStudioStorage.ts).
- Shared waveform peak-envelope extraction used by Speech Studio's existing waveform and Audio Studio: [`audioWaveform.ts`](../../../apps/lycium-web/src/runtime/audioWaveform.ts), [`SpeechWaveform.tsx`](../../../apps/lycium-web/src/components/Tools/SpeechWaveform.tsx).
- Human interface: [`AudioStudioWorkspace.tsx`](../../../apps/lycium-web/src/components/Utilities/AudioStudioWorkspace.tsx) and [`audioStudio.css`](../../../apps/lycium-web/src/components/Utilities/audioStudio.css). Core model, engine, renderer, waveform computation, and persistence do not import React.
- Typed deterministic agent boundary: `audioStudioAgentApi.inspect/execute` in `audioStudioModel.ts`; it validates commands and returns structured success/failure instead of accepting arbitrary executable code.

## Capability review

| Workflow capability | State | Evidence / user impact / next action |
| --- | --- | --- |
| Import local audio and retain original bytes | **implemented** | `decodeAudioFile` and IndexedDB preserve source bytes; browser acceptance test imports a generated PCM WAV. Browser codec availability determines which compressed formats decode. |
| Real sample-derived mono/stereo waveforms and timeline placement | **implemented** | `audioWaveform.ts`, Canvas clip rendering, and waveform assertions in `audio-studio.spec.ts`. Waveform rendering uses the asset envelope, not a new multiresolution tile cache. |
| Trim/reveal, move across tracks, split, duplicate, copy/cut/paste, delete, crop, ripple selection deletion, undo/redo | **implemented** | Deterministic model commands and shared history; model tests cover trim, resize, splitting, crop, and timeline deletion. Browser E2E verifies crop and undo/redo. |
| Multitrack scheduling, gaps/overlap, track gain/pan/mute/solo, clip gain/fades, supported filters/reverse/normalize | **implemented** | Web Audio engine and pure PCM renderer; see runtime tests. Project edits pause playback at the audio-clock position so the mix cannot silently continue with stale scheduling. |
| Actual rendered WAV export with sample rate/channel settings and selected range | **implemented** | Offline PCM16 WAV output; renderer tests inspect sample values; browser test inspects downloaded RIFF/WAVE header, stereo channel count, 48 kHz rate, duration, and nonzero samples. |
| Save/recover/duplicate/delete and portable project archives | **implemented** | IndexedDB persistence, autosave, and `.lycium-audio.zip` backup/restore; archive regression test verifies original bytes and model restoration. Quota errors preserve the prior saved project and report recovery options. |
| Microphone capture on explicit request and stop stream on close | **partial** | `getUserMedia`/`MediaRecorder` captured a decodable clip with Chromium's fake microphone in browser E2E; permission/device failure is surfaced and tracks are stopped. Physical-device recording and an input-level meter remain unverified/not implemented. |
| Familiar keyboard/pointer editing and mobile layout | **partial** | Space, undo/redo, copy/cut/paste, delete, split, Home/End, pointer clip movement/trim and range selection are implemented. Browser testing covers desktop and mobile viewport/overflow; touch ergonomics and assistive-tech review remain. |
| Stereo master peak meter | **implemented** | Meter taps read separate left/right analyzers in the live playback graph; playback hardware and clipping behavior still need an acoustic/device review. |
| Multiresolution waveform cache, track-height resize/reorder, markers, snapping toggle, join/silence operations, track export/stems | **missing** | Long files and large sessions can incur expensive waveform/storage work, and several advanced timeline operations are absent. Add only after representative production sessions demonstrate need. |
| MP3/FLAC/OGG/AAC export, pitch-preserving time stretch, EQ/compression/delay/reverb, noise reduction, spectrum/spectrogram, LUFS analysis | **intentionally excluded** | These require additional codecs or DSP and have distinct correctness/licensing/performance costs. The current supported effects are gain, fades, normalize, reverse, low-pass, and high-pass; a speed control is not advertised as pitch-preserving. |

## Demonstration capability sheet

**Supported demonstrations:**

- **Amplitude and stereo channels:** use the real imported waveform and left/right peak meter; compare channel values and track panning.
- **Frequency and sampling:** import or generate a documented test tone, inspect measured waveform cycles over a known time interval, and compare source sample-rate metadata with export sample rate. The editor does not currently expose a spectrum analyzer or synth generator.
- **Audio filtering:** compare the same source with the implemented low-pass or high-pass effect enabled/disabled, then render and measure sample changes with a deterministic test fixture.
- **Signal gain, fades, and normalization:** apply track/clip gain and fade envelopes, then compare rendered PCM samples and peak reporting.
- **Layering and interference:** place two or more wave sources on separate tracks with overlap and compare synchronized live playback with deterministic mix output. A dedicated phase/interference visualizer is not implemented.

Do not claim formal spectral, loudness, compression, synthesis, or noise-reduction instruction until those capabilities are implemented and validated.

## Import, export, persistence, and runtime limits

- Import cap: 128 MiB per source file. Decoded workspace cap: 512 MiB per browser context. These are explicit guardrails, not a claim that every device can comfortably use the maximum.
- WAV export is PCM 16-bit, mono or stereo, at 22.05, 44.1, 48, or 96 kHz. Other export codecs are not exposed.
- Import uses the current browser's `AudioContext.decodeAudioData`; the file extension does not guarantee that a browser can decode a codec. Unsupported/invalid audio is rejected with an actionable message.
- IndexedDB is local to the current browser profile/origin. There is no cross-device sync or cloud project storage. Portable archive files preserve the project and original source audio.
- Browser recording requires a secure context, a user gesture, permission, and available recording devices. GitHub Pages is HTTPS; localhost is treated as a secure context by browsers.
- This is an essential multitrack editor foundation, not a replacement for a full DAW: no routing graph, automation lanes, destructive spectral editing, advanced time stretch, broad codec export, or plugin ecosystem.

## Existing automated coverage

- Deterministic tests: `audioStudioModel.test.ts`, `audioStudioRender.test.ts`, `audioStudioStorage.test.ts`, and `audioWaveform.test.ts`.
- Browser acceptance: `e2e/audio-studio.spec.ts` imports generated PCM, plays it, selects/crops a region, checks undo/redo and local restoration, and validates the actual downloaded WAV's container, sample rate, channels, duration, and sample values on desktop and mobile Chromium.
- Speech waveform regression: `textToSpeechAudio.test.ts` and the existing Speech Studio/reader checks should be run after shared waveform extraction.

## External references

- [Audacity features](https://www.audacityteam.org/features/)

References are interaction/implementation research; they do not imply endorsement or code reuse. Checked 2026-12-12. Product pages/help guides were reviewed, but no claim of full hands-on comparative benchmarking is made. Current license terms and supported codecs must be refreshed before adding a third-party runtime or codec.

- Competitors: Audacity ([features](https://www.audacityteam.org/features/), [manual](https://www.audacityteam.org/manual/getting-started/basic-audio-editing/)); Adobe Audition ([multitrack](https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html)); REAPER ([manual PDF](https://reaper.fm/userguide/ReaperUserGuide662e.pdf)); Soundtrap ([product](https://www.soundtrap.com/)); BandLab ([Studio guide](https://help.bandlab.com/hc/en-us/articles/115002945153-Getting-Started-with-the-BandLab-Studio)); TwistedWave ([online](https://twistedwave.com/online)); ocenaudio ([features](https://www.ocenaudio.com/en/features)).
- Technical implementations/standards: [WaveSurfer.js repository and BSD-3-Clause license](https://github.com/katspaugh/wavesurfer.js); [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API); [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext); [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder); [Tone.js MIT license](https://github.com/Tonejs/Tone.js); [FFmpeg licensing](https://ffmpeg.org/legal.html); [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm).

## Improvement history

| Date | Change | Verification and remaining limit |
| --- | --- | --- |
| 2026-12-12 | Replaced the legacy trim/playback-speed mockup with a non-destructive multitrack model, browser-local engine and storage, editable timeline, recording path, deterministic WAV renderer, and shared waveform-envelope runtime. | 18 Audio Studio cases and 28 existing speech tests passed; desktop/mobile editing and WAV-export E2E, fake-microphone capture E2E, GitHub Pages static export verification, and static-export Chromium load passed. Physical microphone devices, Safari, Firefox, and acoustic listening remain unverified. |

## Next review

Test on a physical microphone and Safari/Firefox before promoting those paths from partial/unverified; add an input-level meter and device chooser before claiming complete recording ergonomics.


## 2026-12-17 portfolio consolidation

Added measured frequency snapshots and adjustable nondestructive rumble filtering. Broadband denoising and processed-spectrum analysis remain open.

## 2026-12-27 workflow pass

- Fix split affordance: disabled at clip start/end rather than raising an error. New/open/restore/delete project resets cross-project clipboard, time selection and selection-only export; project switches stop old playback. Project management controls cannot start while recording or importing. Existing Audacity/REAPER editing references and browser-native audio engine remain applicable; no dependency or DSP change.
- Tests: synthetic silent WAV via actual workspace, split control at boundary, copy then new project. No acoustic/physical microphone evidence.

## Open-Source Implementations — 2026-12-28 depth review

| Candidate / pin | Source and test evidence | Reuse decision |
| --- | --- | --- |
| [WaveSurfer.js](https://github.com/katspaugh/wavesurfer.js) at [9dc34e7](https://github.com/katspaugh/wavesurfer.js/tree/9dc34e730886db10b001804b51c8beaf7a340b6b), manifest 8.1.7 | [Renderer](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/src/renderer.ts), [regions plugin](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/src/plugins/regions.ts), [canvas slice tests](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/src/__tests__/renderer-slices.test.ts) and [region virtualization tests](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/src/__tests__/regions.test.ts). Tests distinguish writable copies from read-only channel views, drag vs resize, moving duration, listener counts and viewport measurement. | **Reference only; defer selective reuse.** Excellent benchmark for viewport-bounded rendering and stable region gestures; a WaveSurfer player must not become a second editing or playback authority. Reuse Lycium's existing `audioWaveform.ts`, project commands and Canvas render path; prototype only a measured rendering slice if performance requires it. |

The [actual BSD-3-Clause license](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/LICENSE) permits commercial modification and distribution with copyright, license conditions, disclaimer, and non-endorsement obligations. The [reviewed package manifest](https://github.com/katspaugh/wavesurfer.js/blob/9dc34e730886db10b001804b51c8beaf7a340b6b/package.json) lists no runtime dependencies. This is source inspection at a specific upstream commit, not a deployed version or a security audit. Build/test dependencies, any optional runtime integration and release artifact rights would need separate verification before adoption. No source or assets copied.

### Ranked competitive workflow checks

1. **Audacity / ocenaudio: precision edits** — import a deterministic stereo WAV, select a time range by keyboard and pointer, split then undo, trim without losing the original, and compare rendered sample bounds against the expected microsecond-to-frame conversion. Preserve separate clip and time selection. Test short and long timelines, touch and keyboard.
2. **Audition / REAPER / BandLab: multitrack editing** — stage overlapping clips on different tracks, scrub/seek, mute/solo, change gain and pan, then export WAV and compare expected channels and timing. Track reordering/resize and snapping-mode design remain candidates; no parity claim.
3. **WaveSurfer: large waveform responsiveness** — measure scrolling/zooming a long local test recording and inspect draw count, peak array allocation, listener cleanup and frame latency against a documented baseline; first reuse peak envelopes. A visual reference is not evidence of an acoustic or performance improvement.
4. **Portable project recovery** — export and restore the same arrangement in a clean browser, compare source bytes, timeline, mix and rendered samples. Confirm quota failure retains prior saved data and provides actionable recovery. Physical microphone, acoustic listening, representative mobile and Safari/Firefox checks remain open.
