---
tool: memory-palace
name: "Memory Palace Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/memory-palace
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Memory Palace Builder

## Purpose and users

Associate facts with memorable locations and visual cues, then practice retrieval.

## 2026-12-15 scoped refinement

Recall mode now requires an explicit reveal action instead of relying on hover, and supports a session-only Remembered/Review again self-rating. Toggling the mode starts a fresh rating session. Persistence waits for local-storage hydration. Reworked station cards and responsive entry controls with theme tokens.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-26 focused workflow refinement

- Workflow reference: [Art of Memory palace construction](https://artofmemory.com/blog/how-to-build-a-memory-palace/) emphasizes selecting a reproducible station sequence and revising it after testing; [Anki browse](https://docs.ankiweb.net/manual/browsing) supports editing notes and repositioning cards. Station editing preserves identity and lets users correct cue/fact/location; route order is editable before recall and persists on reload. Recall hides the authoring controls. No spaced-repetition algorithm introduced.

Sources reviewed via first-party documentation; no direct competitor interface test or maturity promotion. Existing browser-local state pattern and native controls reused. Deterministic end-to-end coverage added in `e2e/dec26-planning-personal.spec.ts`; all five workflows plus populated-layout width checks passed in a minified component fixture on desktop Chromium and Pixel 7 (12 total checks). Screenshots inspected; minor control sizing/order refinements made and rerun passed. Full route, theme, embedding, CI, and live production verification remain pending integrated runner.

### Open-Source Implementations
- [Anki repository](https://github.com/ankitects/anki/tree/fd8bcb46cefe2f8178b28b181c06e73e36d994ec), exact reviewed HEAD; repository license API returned NOASSERTION for [LICENSE](https://github.com/ankitects/anki/blob/fd8bcb46cefe2f8178b28b181c06e73e36d994ec/LICENSE), with no reuse rights inferred. Relevant upstream UI files `qt/aqt/forms/reposition.py` and `qt/aqt/forms/reposition.ui`. Reference only; no Python/Qt integration, code copy, or upstream dependency adoption. Lycium's simple adjacent swaps do not require a card scheduling engine.

## External references

- [Art of Memory palace construction](https://artofmemory.com/blog/how-to-build-a-memory-palace/) — competitive/workflow; documents app-supported organization and review of loci. Benchmark ordered station navigation, cue/answer separation and review planning.
- [Anki browse](https://docs.ankiweb.net/manual/browsing)
- [Anki repository](https://github.com/ankitects/anki/tree/fd8bcb46cefe2f8178b28b181c06e73e36d994ec)

- [Memrise](https://www.memrise.com/) — adjacent workflow; Documents an exposure, recall and reproduction sequence for language learning; use as a recall progression pattern only, not a palace competitor.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## 2026-12-30 bounded workflow refinement

Art of Memory station sequence and Anki note editing references remain applicable. Previously switching to recall discarded unsaved location/cue/fact edits; the quiz now preserves the authoring draft and hides destructive station controls. A separately reversible removal restores the same station, identity, fact, and route position during the session. Session-only undo does not survive reload; station data itself does. Coverage: dec30-learning.spec.ts memory quiz draft and deletion recovery.

Existing documented references and internal implementations reviewed; no upstream source or dependency adopted. Candidate regression coverage added; integrated browser/production verification pending. No maturity or scores changed.
