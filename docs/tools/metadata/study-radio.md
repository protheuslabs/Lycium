---
tool: study-radio
name: "Study Radio"
classification: utility
subject: "Study & Teaching"
route: /utilities/study-radio
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-26
---

# Study Radio

## Purpose and users

Listen to continuous lo-fi radio while you study. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Noisli](https://www.noisli.com/how-it-works) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Curated playlists and a timer keep session selection distinct from playback; benchmark unobtrusive session controls and continuity, not audio content reuse.

- [DataMind FM embed docs](https://datamind.fm/embed/) — Use the documented embed and message API, verify exact origin and frame source, retain attribution, and check current browser/audio behavior.
- [Lofi Cafe embed](https://loficafe.net/embed/studying) — Compare supported embed controls, station behavior, attribution, and playback continuity; verify current terms before integration.

## Verified baseline

- Registered in the utility catalog with direct route `/utilities/study-radio`; the same component opens a persistent player dock mounted by the app layout.
- Uses DataMind FM's documented mini iframe and `postMessage` controls for play/stop, mute, volume, and now-playing. The provider requires its “Powered by DataMind FM” attribution link and permits free embeds.
- Browser-local page navigation preserves the iframe because the audio host is mounted in the root layout. Closing the dock sends stop and unmounts the frame; audio is therefore not intended to survive an explicit close or full reload.
- Narration coordination mutes only if the radio was playing and unmuted when narration begins, then unmutes after narration ends.
- Added a pure message adapter that requires both the exact provider origin and current iframe source; it rejects unrelated/malformed messages, clamps provider volume, and provides a safe offline-title fallback. Deterministic adapter coverage was added.
- Chrome confirmed a user-started stream reaches “LIVE” with current-track information; volume and mute controls changed both in the provider and Lycium's dock. The rendered desktop dock was inspected with the real embed.
- Lycium's desktop/mobile integration checks cover commands, dock persistence across internal navigation, narration mute/restore, and preserving a manual mute. Codec/bitrate remain unpublished, and acoustic quality was not independently assessed.

## Improvement history

| Date | Change | Evidence and remaining limit |
| --- | --- | --- |
| 2026-12-07 | Extracted and tested DataMind FM message validation and state parsing. | Deterministic tests cover origin/source matching, invalid messages, volume clamping, and offline state. Audible playback and desktop/mobile rendered review remain open. |
| 2026-12-07 | Verified the live provider and Lycium dock in Chrome; added desktop/mobile integration coverage and fixed a manual-mute/narration timing race. | The browser reported “LIVE” and track information; real dock render inspected; tests cover volume, mute/restore, navigation persistence, and stop/close. No published codec/bitrate; acoustic quality was not independently assessed. |

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/tools-landing.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Increased dock padding and made the current provider track the visual primary line, including an explicit unavailable state when metadata is missing. Existing message/state model is unchanged; direct route returns 200, but rendered dock review is pending until browser access is stable.

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Assess perceived audio quality if hardware listening is available; keep DataMind as the initial provider unless a concrete quality or browser limitation emerges.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Upgrade the existing persistent radio dock with clearer playback and volume controls, plus actual track metadata where the provider supplies it. 2026-12-08 — Increased dock padding and made the current provider track the visual primary line, including an explicit unavailable state when metadata is missing. Existing message/state model is unchanged; direct route returns 200, but rendered dock review is pending until browser access is stable.

## 2026-12-26 scoped improvements

- Rechecked the first-party [DataMind embed documentation](https://datamind.fm/embed/): provider state and current track are authoritative, with playback and volume commands through the player. Route previously toggled local pretend playback, favorite and volume without controlling the real iframe; local ambient sliders similarly did not drive sound.
- Removed these faux controls: route plainly opens the real persistent radio dock (which is still the sole authoritative playback/volume/mute UI). Ambient section links to the existing working Ambient Sound Mixer using client navigation rather than presenting simulated knobs. Candidate browser test intercepts a synthetic provider iframe, checks one volume control and dock persistence when navigating to mixer. No audio fetched during this review.

Verification pending combined desktop/mobile browser and production release checks. No new dependency or copied source; existing browser primitives reused.
