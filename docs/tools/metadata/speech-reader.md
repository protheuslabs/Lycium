---
tool: speech-reader
name: "Speech Reader"
classification: utility
subject: "Study & Teaching"
route: /utilities/speech-reader
priority: standard
review_status: implementation-in-progress
last_substantive_review: 2026-12-08
maturity: unassessed
---

# Speech Reader

## Purpose and scope

Provide a compact Quick Tools workflow for pasting a short passage, selecting a Kokoro voice, generating speech locally, and playing or downloading WAV output. Long-form editing and production belong in Speech Studio. Document imports, OCR, reading history, and bookmarks belong to the Library Reader pending an audited workflow decision.

## External references

- [Speechify Studio pricing](https://speechify.com/pricing-studio/) — current plan/credit/export comparison reference; details are time-sensitive.
- [NaturalReader personal-version features](https://help.naturalreaders.com/en/articles/8823808-what-features-are-available-in-naturalreader-ai-text-to-speech-personal-version) — document reading and follow-along reference; personal terms and export constraints apply.
- [Speech Studio metadata](text-to-speech-reader.md) — shared service, licensing, voice, privacy, and generation constraints.

## Competitive maturity assessment

- **Maturity:** unassessed. The UI and Quick Tools flow are new and have not yet been inspected in a browser.
- **Core workflow:** paste passage → select voice → generate locally → listen/download.
- **Capability comparison:** single local model and one-speaker passage generation; no document import, OCR, reading history, bookmarks, synchronized document highlight, or cross-device library. These are not assumed to be compact-reader requirements; review the Library Reader boundary before planning them.
- **Evidence and gaps:** route registration and service reuse are implemented; actual browser behavior, playback reliability, accessibility, responsive layout, and successful download remain unverified.
- **Differentiation:** short, private, quota-free local speech generation available directly from Quick Tools.
- **Prioritized next work:** inspect actual compact popup and direct route; verify cancellation, errors, voice persistence, audio download, mobile and both themes; retain the compact scope unless evidence shows a repeated need for document features.
- **Advancement conditions:** assign M1 only after the primary flow is observed working; assign M2 after independent use, output, error/retry, accessibility, and responsive checks are verified. Higher levels require a defined comparative scope.

## Improvement history

2026-12-08: added compact UI over the shared `speechService`; reads the existing Speech Studio voice preference and stores no passage text. Browser inspection is pending.

First-cycle competitive refinements (2026-12-09): added sentence segmentation (`splitSpeechSentences`), WAV-measured sentence timestamps (`inspectWaveBlob` + `activeTimedSentenceIndex`), and an interactive follow-along transcript in `SpeechReaderUtility` that highlights the currently spoken sentence during `<audio>` playback and allows click-to-seek without leaving the compact reader workflow. Verification: TypeScript, 8 `textToSpeechReaderModel.test.ts` unit tests, and LOC guard pass (live browser audio/model execution pending).

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display the current spoken sentence with synchronized highlighting while generated audio plays. Keep the compact workflow focused.
