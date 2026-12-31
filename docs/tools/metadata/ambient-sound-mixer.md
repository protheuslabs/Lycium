---
tool: ambient-sound-mixer
name: "Ambient Sound Mixer"
classification: utility
subject: "Study & Teaching"
route: /utilities/ambient-sound-mixer
priority: flagship-candidate
review_status: implementation-and-rendered-review-complete-acoustic-review-pending
last_substantive_review: 2026-12-08
---

# Ambient Sound Mixer

## Purpose and users

Mix generated ambience and noise textures for focus. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [myNoise](https://mynoise.net/NoiseMachines/help.php) (competitive; first-party page reviewed 2026-12-27, not executed). Adjust individual sound components with sliders, presets and mini-player; consider labeled per-channel sliders and portable saved mix presets.
- [A Soft Murmur](https://asoftmurmur.com/) (visual/workflow; first-party page reviewed 2026-12-27, not executed). Minimal ambient mixing interface; benchmark single-screen volume control without hiding pause or mute.

- [Noisli](https://www.noisli.com/) — Study layered sound selection, individual/master volume, and preset workflows; use only original, licensed, or procedural audio.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Sliders, saved presets, active levels, and stop-all work in the standalone route. Current levels and presets are stored in browser local storage.
- A persistent app-layout Web Audio host receives mix updates, so generated playback can continue across internal page navigation.
- The first-cycle rendered audit found nine independent source sliders and preset controls, but no sound affordance or active-state grouping. The controls are now arranged as recognizable, independently adjustable sound tiles; tapping a tile toggles it at a gentle 35% default, and sliders retain per-source control.
- Initial source review found every layer reused the same white-noise buffer. Each active layer now gets an independent generated buffer, with distinct white, pink, or brown noise according to the selected source.
- The standalone interface was rendered and inspected in desktop/mobile sizes and light/dark themes. Browser checks verify slider independence, saving/restoring presets, stop-all, and viewport bounds through the shared desktop/mobile projects.
- Acoustic listening review remains incomplete; deterministic signal tests establish different noise generation but do not establish that the ambience sounds natural or pleasing.

## Improvement history

| Date | Change | Evidence and remaining limit |
| --- | --- | --- |
| 2026-12-07 | Added independent, colored noise buffers per active layer. | Deterministic tests cover repeatability, finite output, distinct noise colors, and source mapping. Browser checks passed on desktop/mobile in light/dark themes, covering persisted independent levels and presets. Human listening review remains open. |

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- No matching test filename/content was found by the initial audit; inspect the relevant model and route suites before adding or changing tests.

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Listen to each generated texture and a few combinations on representative speakers/headphones, then tune only where audible evidence shows a weakness. Verify that the active sound continues across an internal navigation and stops when all levels are zero. The current tests verify storage and model behavior, not subjective acoustic quality.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Replace the predominantly form-like controls with individual sound tiles, recognizable icons and independent volume sliders. Reference: Noisli. Verified responsive standalone route and desktop/mobile browser coverage for independent levels, preset persistence, stop-all and popup bounds.

## Design reference review — 2026-12-08

- [Noisli sound mixer features](https://www.noisli.com/features) and its public landing-page preview show selectable sound layers and combinations. Its authenticated app workspace was unavailable without signing in, so Lycium adopts only the independently verified source selection and saved-combination pattern.
- The tile UI preserves the existing browser-generated sound model; labels remain explicit that audio is procedural and not streamed. Acoustic quality remains unreviewed.
- Browser regressions passed on desktop and mobile. This closes the visual/interaction candidate only; it does not establish acoustic quality.

## 2026-12-25 reference-backed playback control

- **Product references (documentation reviewed):** [Noisli sound control](https://support.noisli.com/how-do-i-play-a-sound/) distinguishes sound playback and individual levels, [myNoise's player manual](https://mynoise.net/NoiseMachines/help.php) and [Android FAQ](https://mynoise.net/Android/EN/FAQ.php) describe playback controls separate from slider settings, and [Coffitivity's documentation](https://the-buzz.coffitivity.com/help/what-is-coffitivity/) describes playing and pausing a selected blend. These are documented workflow references; the external players were not listened to or directly compared.
- **Gap:** briefly silencing the mix required zeroing every level, destroying the selected balance. Pause/resume sends a zero-level command to the existing audio host while retaining the original and any subsequent adjusted slider levels; local pause state survives reload. Stop all remains a destructive reset to zero only on explicit selection.
- **Acceptance:** production-minified component browser tests in Desktop Chrome and Pixel 7 start two sources, verify the pause event carries zeroes while sliders retain their values, reload and resume with the exact prior levels, and stop/reset. Route test `e2e/dec25-study-parity.spec.ts`; existing deterministic ambient model tests pass. This checks actual UI/storage/audio-host command contract, not subjective acoustic quality. Hosted CI and live replay remain pending.
- Reuses existing generated-noise sources and shared audio host. No recording, external audio, library or code copied. No maturity promotion.

## 2026-12-31 preset library management

Existing Noisli and myNoise documented saved-mix controls motivate deleting obsolete presets without muting or changing the currently selected sound mix. The saved list only supported creating/replacing presets. Add explicit selection and remove only the selected name, preserving the active mix and all other presets across reload. Candidate acceptance: save two mixes, remove one, keep its currently playing configuration and reload the remaining preset. `ambientSoundModel.test.ts` and `e2e/dec31-focus.spec.ts`; hosted verification pending. Existing procedural mix model and storage reused, no external dependency or audio copied; no rating changes or listening-quality claims. Next gap: portable presets and acoustic testing.
