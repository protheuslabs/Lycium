---
tool: teleprompter
name: "Teleprompter"
classification: utility
subject: "Study & Teaching"
route: /utilities/teleprompter
priority: standard
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-26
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

- [CuePrompter](https://cueprompter.com/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Browser script scrolling offers an accessible alternative to hardware; benchmark the paste-to-play progression and persistent speed control.
- [Teleprompter.com](https://www.teleprompter.com/faq/how-can-i-control-the-scrolling-speed-of-the-script-in-teleprompter) — **competitive/interaction, reviewed 2026-12-27 via first-party documentation/public product page.** Dedicated visible speed bar adjusts reading pace; evaluate reachable speed changes while scrolling without obscuring the script.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2026-12-16 scoped refinement

- Implemented the keyboard shortcuts already described in the sample script, with bounds and editable-field safeguards.
- Replaced the fixed 240 px text window with a responsive-height stage, center reading guide, and explicit keyboard hint.
- Verification: TypeScript, targeted ESLint, and Chromium desktop/mobile E2E (2 passed); desktop stage rendering was inspected.

## Next review

Test mirror alignment in a physical teleprompter/reflector setup, browser fullscreen behavior on mobile, and smooth scrolling at long-script boundaries. No competitive maturity score is assigned.

## 2026-12-26 scoped improvements

- Competitive workflow reference: [Teleprompter.com speed control](https://www.teleprompter.com/faq/how-can-i-control-the-scrolling-speed-of-the-script-in-teleprompter) and [platform features](https://www.teleprompter.com/platform-features) document mid-take pace controls and full-screen script presentation. Lycium adapts these patterns without copying code.
- Fix fractional frame increments at slow scroll speeds by accumulating subpixel movement; cap suspended frame jumps. Fullscreen now exposes start/pause, slower/faster, and exit for touch users, with browser rejection explained. Candidate desktop/mobile regression covers low-speed movement and fullscreen control or unsupported feedback.

Verification pending combined desktop/mobile browser and production release checks. No new dependency or copied source; existing browser primitives reused.

## 2026-12-30 bounded workflow refinement

CuePrompter and Teleprompter.com pace-control documentation remain applicable. Starting a completed reading take now repositions to the beginning, consistently via keyboard, primary and fullscreen controls, rather than immediately stopping at the end. Editing the script pauses and resets the playhead; blank scripts cannot start. Native scrolling and existing stage controls retained. dec30-learning.spec.ts covers restart at end, editing a take and blank playback; physical mirror fidelity not assessed.

Existing documented references and internal implementations reviewed; no upstream source or dependency adopted. Candidate regression coverage added; integrated browser/production verification pending. No maturity or scores changed.
