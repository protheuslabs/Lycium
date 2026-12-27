---
tool: screen-recorder
name: "Screen Recorder"
classification: utility
subject: "Study & Teaching"
route: /utilities/screen-recorder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
maturity: unassessed
last_substantive_review: 2026-12-26
---

# Screen Recorder

## User journey and scope

Capture a screen, window, or browser tab with optional microphone input; stop, preview, and download a local browser-supported MP4/WebM recording. It does not upload, edit, or transcode the captured media.

## External references

- [OBS Studio quick start](https://obsproject.com/kb/quick-start-guide/) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Source selection, audio meters and separate start/stop recording actions; benchmark an explicit capture-state indicator and input status without requiring streaming.
- [Loom Screen Recorder](https://www.loom.com/screen-recorder) — workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Choose screen, microphone and webcam modes, then start and stop; make the supported browser capture options explicit and avoid implying cloud upload.

- [MDN: `MediaDevices.getDisplayMedia()`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) — browser permission and display capture API.
- [MDN: `MediaRecorder`](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) — browser recording lifecycle and output chunks.

## 2026-12-16 scoped refinement

- Added an elapsed capture timer and a responsive preview/download card with a local clear action.
- Microphone denial is now clearly reported while allowing screen capture to continue. Capture stops when the selected display track ends; unmount cleanup stops active recording/tracks and revokes preview object URLs.
- Verification: TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (2 passed) with mocked media APIs. The recording-state UI was visually inspected at desktop size. Real capture, microphone hardware, and browser codec compatibility remain unverified in this pass.

## Implementation boundary

Uses native browser capture and recording APIs; no third-party media stack was introduced. Screen audio and microphone availability depend on browser and user permission. The exported container follows the active browser recorder (MP4 or WebM).

## Next review

Verify real display selection, microphone permission, system audio, and WebM playback on supported desktop browsers and a physical microphone before making broader compatibility claims.

## 2026-12-26 scoped improvements

- Competitive workflow reference: [OBS formats guide](https://obsproject.com/kb/audio-video-formats-guide/) documents that containers affect playback/editor compatibility; browser output cannot be labeled WebM if MediaRecorder emits MP4. Existing MDN capture and recording API references support the narrower browser-local implementation.
- Prevent concurrent capture prompts, lock mic selection while permission is pending, and stop tracks if the capture resolves after unmount. Download filename and label now reflect the actual MP4/WebM container instead of pretending all data is WebM; no transcoding. Candidate Chromium desktop/mobile regression simulates permission and MP4 data. Physical capture and codec playback remain unverified.

Verification pending combined desktop/mobile browser and production release checks. No new dependency or copied source; existing browser primitives reused.

## Open-Source Implementations

[OBS Studio 31.1.2](https://github.com/obsproject/obs-studio/tree/31.1.2), [GPL-2.0 license text](https://github.com/obsproject/obs-studio/blob/31.1.2/COPYING) and [frontend recording controller](https://github.com/obsproject/obs-studio/blob/31.1.2/frontend/widgets/OBSBasic.cpp) checked December 26. Reference only; C++ desktop capture stack and device access are unsuitable for a browser-only screen recorder. Keep native MediaRecorder. No upstream code, dependencies, or license obligations inherited.
