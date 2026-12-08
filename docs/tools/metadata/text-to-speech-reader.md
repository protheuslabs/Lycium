---
tool: text-to-speech-reader
name: "Text-to-Speech Reader"
classification: utility
subject: "Study & Teaching"
route: /utilities/text-to-speech-reader
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Text-to-Speech Reader

## External references

- [MDN: SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) — Browser API reference for available voices, speaking, pausing, resuming, canceling, and browser-specific behavior.

## Existing capability audit

- Flashcards already uses browser `speechSynthesis` for card audio and exposes voice/rate choices.
- Lecture playback has a separate narration controller for synchronized lesson scripts and generated audio; the Reader must not become a parallel lecture player.
- No general paste-and-listen reader exists in the utility registry. The Web Speech API provides the required device speech without adding a service or dependency.

## Product scope

Read pasted or typed text aloud using voices available in the current browser/device. Support play, pause, resume, stop, voice selection, speech rate, word count, estimated read time, and local text/settings persistence.

## Constraints

- Speech availability and voice quality depend on the browser/device; do not promise a specific voice or offline behavior.
- Keep learner lecture playback in the unified Lecture Player and flashcard pronunciation within Flashcards.
- Do not upload text or imply cloud synchronization.

## Acceptance evidence

- Deterministic tests for saved settings normalization and reading-time estimates.
- Browser verification of speech requests and controls, local persistence, direct route, Quick Tools, desktop/mobile, light/dark, and rendered layout.

## Improvement history

Implemented and reviewed on 2026-12-07. The reader includes native speech playback, timed one-word-at-a-time speed reading, and a keyboard-controlled reading ruler. Three deterministic settings/time/reading tests and desktop/mobile browser cases pass for speech and speed-reader controls, ruler line navigation, local preferences, Quick Tools, and light/dark responsive rendering. Screenshots were inspected. TypeScript and registry metadata parity verify all 75 registered tools. Browser tests stub speech output to verify control behavior; audible quality and voice availability remain device-dependent and were not acoustically assessed.
