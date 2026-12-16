---
tool: screen-recorder
name: "Screen Recorder"
classification: utility
subject: "Study & Teaching"
route: /utilities/screen-recorder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
maturity: unassessed
last_substantive_review: 2026-12-16
---

# Screen Recorder

## User journey and scope

Capture a screen, window, or browser tab with optional microphone input; stop, preview, and download a local WebM recording. It does not upload, edit, or transcode the captured media.

## External references

- [MDN: `MediaDevices.getDisplayMedia()`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) — browser permission and display capture API.
- [MDN: `MediaRecorder`](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) — browser recording lifecycle and output chunks.

## 2026-12-16 scoped refinement

- Added an elapsed capture timer and a responsive preview/download card with a local clear action.
- Microphone denial is now clearly reported while allowing screen capture to continue. Capture stops when the selected display track ends; unmount cleanup stops active recording/tracks and revokes preview object URLs.
- Verification: TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (2 passed) with mocked media APIs. The recording-state UI was visually inspected at desktop size. Real capture, microphone hardware, and browser codec compatibility remain unverified in this pass.

## Implementation boundary

Uses native browser capture and recording APIs; no third-party media stack was introduced. Screen audio and microphone availability depend on browser and user permission. The exported container is WebM as produced by the active browser recorder.

## Next review

Verify real display selection, microphone permission, system audio, and WebM playback on supported desktop browsers and a physical microphone before making broader compatibility claims.
