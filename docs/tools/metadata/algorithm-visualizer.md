---
tool: algorithm-visualizer
name: "Algorithm Visualizer"
classification: utility
subject: "Engineering"
route: /utilities/algorithm-visualizer
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
last_substantive_review: 2026-12-29
---

# Algorithm Visualizer

## Purpose and scope

Watch Bubble, Selection, and Insertion Sort step through arrays live. Source inspection: `AlgorithmVisualizerUtility.tsx`. Source supports bubble, selection, insertion sorting and comparison counts; evaluate meaningful step/reset/input acceptance before awarding maturity.

## External references

- [VisuAlgo](https://visualgo.net/en/sorting) — Competitive/workflow; animated sorting algorithms with teaching explanations and quiz modules; benchmark operation highlighting and step narration.
- [Toptal Sorting Algorithms Animations](https://www.toptal.com/developers/sorting-algorithms) — Visual/workflow; compare algorithms on random, nearly sorted, reversed and duplicate-heavy inputs; offer repeatable input presets and consistent comparison counts.
- [USFCA Algorithm Visualizations](https://www.cs.usfca.edu/~galles/visualization/ComparisonSort.html) — Competitive/workflow; dedicated comparison sorting visualization; benchmark step playback and algorithm choice as educational interaction, exact controls still need hands-on review.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.

## 2026-12-29 focused workflow refinement

Precomputed deterministic sorting frames preserve the input multiset even when paused mid-insertion, retain cumulative comparisons during resume, and replay from identical input. Counts include terminating insertion comparisons. The initial example is stable across server and client hydration; Shuffle still selects random values. Existing VisuAlgo, Toptal and USFCA workflow references guide playback; no upstream implementation selected, native adjacent swaps are small and independently tested. Model tests cover all three algorithms, browser scenario pauses/resumes insertion. Next: editable input and single-step controls. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.
