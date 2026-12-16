---
tool: teleprompter
name: "Teleprompter"
classification: utility
subject: "Study & Teaching"
route: /utilities/teleprompter
priority: standard
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-16
---

# Teleprompter

## User journey and scope

Paste or edit a speaking script, adjust reading speed and type size, optionally mirror the prompt for a reflective setup, and run the text in a fullscreen-capable reading window. It is a local scrolling prompt, not a camera-based eye tracker or recording system.

## Current capabilities

- Adjustable speed and font size, play/pause, reset, mirror, and fullscreen through native browser APIs.
- Space toggles playback; Up/Down adjusts speed by 5 px/s within the supported 10–140 px/s range when focus is outside editable and interactive controls.
- Playback stops when the scroll reaches the end. Textarea typing retains normal Space and arrow behavior.
- The responsive stage includes a center reading band and grows with viewport height.

## External references

- [MDN: `KeyboardEvent.key`](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key) — keyboard interaction implementation reference. Native key handling is scoped to non-editable focus targets; no new dependency was introduced.

## 2026-12-16 scoped refinement

- Implemented the keyboard shortcuts already described in the sample script, with bounds and editable-field safeguards.
- Replaced the fixed 240 px text window with a responsive-height stage, center reading guide, and explicit keyboard hint.
- Verification: TypeScript, targeted ESLint, and Chromium desktop/mobile E2E (2 passed); desktop stage rendering was inspected.

## Next review

Test mirror alignment in a physical teleprompter/reflector setup, browser fullscreen behavior on mobile, and smooth scrolling at long-script boundaries. No competitive maturity score is assigned.
