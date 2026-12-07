---
tool: study-radio
name: "Study Radio"
classification: utility
subject: "Study & Teaching"
route: /utilities/study-radio
priority: flagship-candidate
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-07
---

# Study Radio

## Purpose and users

Listen to continuous lo-fi radio while you study. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [DataMind FM embed docs](https://datamind.fm/embed/) — Use the documented embed and message API, verify exact origin and frame source, retain attribution, and check current browser/audio behavior.
- [Lofi Cafe embed](https://loficafe.net/embed/studying) — Compare supported embed controls, station behavior, attribution, and playback continuity; verify current terms before integration.

## Verified baseline

- Registered in the utility catalog with direct route `/utilities/study-radio`; the same component opens a persistent player dock mounted by the app layout.
- Uses DataMind FM's documented mini iframe and `postMessage` controls for play/stop, mute, volume, and now-playing. The provider requires its “Powered by DataMind FM” attribution link and permits free embeds.
- Browser-local page navigation preserves the iframe because the audio host is mounted in the root layout. Closing the dock sends stop and unmounts the frame; audio is therefore not intended to survive an explicit close or full reload.
- Narration coordination mutes only if the radio was playing and unmuted when narration begins, then unmutes after narration ends.
- Added a pure message adapter that requires both the exact provider origin and current iframe source; it rejects unrelated/malformed messages, clamps provider volume, and provides a safe offline-title fallback. Deterministic adapter coverage was added.
- Provider testing has not confirmed audible playback, perceived codec/bitrate quality, or rendered responsive behavior. DataMind's embed docs do not publish bitrate/codec details.

## Improvement history

| Date | Change | Evidence and remaining limit |
| --- | --- | --- |
| 2026-12-07 | Extracted and tested DataMind FM message validation and state parsing. | Deterministic tests cover origin/source matching, invalid messages, volume clamping, and offline state. Audible playback and desktop/mobile rendered review remain open. |

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/tools-landing.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Run the player in a real browser and confirm audio starts after a user gesture, mute/volume/stop work, browser playback does not unexpectedly terminate across internal navigation, narration mute/restore behaves as intended, and the dock fits desktop/mobile in both themes. Keep DataMind as the initial provider unless the listening/browser evaluation reveals a concrete limitation.
