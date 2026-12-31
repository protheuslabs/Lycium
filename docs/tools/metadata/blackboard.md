---
tool: blackboard
name: "Blackboard"
classification: studio
subject: "Creative"
route: /tools/blackboard
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Blackboard

## Purpose and users

Draw and arrange scientific illustrations. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Miro](https://help.miro.com/hc/en-us/articles/360017572054-Sticky-notes) (workflow; first-party page reviewed 2026-12-27, not executed). Create and edit sticky notes by drag or toolbar, with bulk editing; consider grouped selection and predictable note color/text contrast.
- [Microsoft Whiteboard](https://support.microsoft.com/en-us/whiteboard/draw-and-ink-in-whiteboard) (competitive; first-party page reviewed 2026-12-27, not executed). Freehand ink and drawing controls; compare discoverability of pen, eraser and stroke width for teaching.
- [FigJam](https://help.figma.com/hc/en-us/articles/1500004414542-Create-diagrams-and-flows-with-connectors-in-FigJam) (visual/workflow; first-party page reviewed 2026-12-27, not executed). Connect shapes directly on a canvas; compare straightforward connectors and editable labels for live explanation.

- [Excalidraw getting started](https://plus.excalidraw.com/how-to-start) — Study shortcut discoverability, fast canvas creation, and low-friction export/share; do not copy visual assets or conflate collaboration with local documents.
- [tldraw editor docs](https://tldraw.dev/sdk-features/editor) — Study semantic editor operations, selection/history, and document APIs before building custom canvas behavior.

- [draw.io export and editable file formats](https://www.drawio.com/docs/manual/export/) — Competitive/workflow for educators making diagrams and technical diagrams: distinguish standalone images from embedded editable diagrams; compare selected-object export and clear native-document versus image choices.
- [OpenBoard](https://openboard.ch/en) — Competitive classroom workflow for educators: pen-tablet and projector teaching configurations; benchmark low-distraction board navigation and legible projected labels rather than assuming desktop-native drivers can be transplanted into a web app.
- [OneNote ink tools](https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/learn-more-about-drawing-tools) — Interaction reference: lasso selects ink and different erasers distinguish entire strokes from partial ink. Compare pointer/tablet affordances, undo feedback and contextual controls, not OneNote notebook cloud services.
- [GeoGebra Geometry](https://www.geogebra.org/geometry) — Specialized scientific visual/interaction reference: construction tools for points, lines and centered circles. Evaluate whether geometry constraints offer value beyond freehand figures for science instruction; don't claim mathematical construction parity from visual resemblance.

### Implementation-aware comparison (2026-12-28)

Nine distinct product references, including direct whiteboards, teaching-specific workflows and geometry/diagram specialists. Public first-party documentation/product descriptions reviewed; no interactive comparative session, accessibility audit, performance run, or production test in this metadata pass. Existing quality profile remains unevaluated.

| Workflow | Source observation (not runtime verification) | Benchmark and proposed acceptance |
| --- | --- | --- |
| P1: Save editable lesson and export illustration | `Blackboard.tsx` uses localStorage, debounced save, native parse/import, and SVG/PNG export; `blackboardExport.ts` renders equations with foreignObject/MathML | draw.io, Excalidraw: create ink, shape, arrow, equation, and instrument; reopen native document and retain editable objects/IDs; export selection and entire board; check visual fidelity in at least two intended viewers. Add regression to blackboardExport.test.ts and blackboard.spec.ts. Avoid promising editable SVG round-trip. |
| P1: Responsive teaching canvas | Existing SVG pointer handlers, selection, resize, rotate, alignment guides and recognition; history hook and keyboard handler already wired | OneNote/OpenBoard: draw with mouse and touch, cancel gesture without orphan object, undo recognized shape as one action, check 375px reachable tools and keyboard focus. Extend blackboardShapeRecognition.test.ts and blackboard.spec.ts; capture same board in projected desktop and phone views. |
| P2: Connect and revise a scientific diagram | Current line/arrow model and object rendering in blackboardModel.ts/BlackboardObjectView.tsx | FigJam/draw.io: test moving connected boxes and labels, then undo/reopen; investigate semantic connectors only after proving a repeated teacher workflow needs them. Geometry constraints from GeoGebra are optional specialized scope. |

Reuse first: SVC-08 in docs/shared-primitives.md already identifies SVG/canvas and history-adjacent editor infrastructure; retain Blackboard schema/API, instrument snapshots and selection-aware export, and consider shared connector semantics only after genuine cross-tool demand. Do not replace scientific objects with generic raster sketches.

## Open-Source Implementations

- **Excalidraw** — [source repository](https://github.com/excalidraw/excalidraw), reviewed tag v0.18.0 / commit `817d8c553c3389650f8b4503984a6d4a5d2f0c11`. [Pinned MIT license](https://github.com/excalidraw/excalidraw/blob/817d8c553c3389650f8b4503984a6d4a5d2f0c11/LICENSE) permits commercial copying/modification under its copyright and permission-notice requirements. Candidate locations: [document restore](https://github.com/excalidraw/excalidraw/blob/817d8c553c3389650f8b4503984a6d4a5d2f0c11/packages/excalidraw/data/restore.ts), `packages/excalidraw/element/binding.ts`, `packages/excalidraw/scene/export.ts`; tests `packages/excalidraw/tests/data/restore.test.ts`, `tests/binding.test.tsx` and `tests/scene/export.test.ts` (latter two relative to packages/excalidraw). Study migration, connector movement and native versus image exports.
- **Integration decision:** reference-only now; evaluate selective source reuse or component integration only if a documented isolated gap exists. Browser React approach is plausible but no schema, static-export, asset, bundle, touch or accessibility compatibility proof; dependency licenses, third-party fonts/assets, security and current maintenance availability remain unverified. Whole-app fork would replace working scientific-instrument and native document semantics and is not justified. No code copied, dependency added, or primitive registered. Before adoption verify the exact dependency/asset license chain, independently test saved scientific boards and define pinned upstream sync/security review and attribution.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check editing shortcuts, document round-trip, and export clarity; improve the weakest demonstrated workflow. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check document round-tripping, shortcuts, selection/focus, responsive canvas, and reduced motion.
- **Correctness constraints:** Preserve editable source documents and avoid implying a rendered preview is a lossless export.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/blackboard.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/native-slide-transitions.spec.ts`
- `apps/lycium-web/e2e/slideshow-scientific-content.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardApi.test.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardAuthoringExperiments.test.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardExport.test.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardModel.test.ts`
- `apps/lycium-web/src/components/Embedding/embedProtocol.test.ts`
- `apps/lycium-web/src/components/Slideshow/scientificVisuals.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowApi.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowModel.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- 2026-12-31: **Group-preserving duplication and canceled-gesture recovery.** Duplicating grouped teaching figures now generates a separate group with new identifiers, keeps relative stacking, and puts copies above the highest current layer, even after repeated layer rearrangements. Previously copies discarded group membership and could remain behind unrelated objects. Pointer cancellation (e.g. interrupted touch or pointer input) now discards in-progress drawing/transform/erase previews rather than committing incomplete actions. Benchmarks: Miro/FigJam grouped drawing workflow and OneNote's pen/eraser controls; existing local history/model remains the appropriate implementation (tldraw/Excalidraw reference-only). Unit layer/group fixture plus direct-route cancellation test in `dec31-core.spec.ts`. Next: independently test cancel across pointer devices and clipboard group preservation. No external code adopted or maturity claim.
First-cycle competitive refinements (2026-12-09): added `recognizeBlackboardShape` in `blackboardShapeRecognition.ts` and wired `document.settings.shapeRecognition` (with a `Shapes` toggle button in `.blackboard-canvas-options`) in `Blackboard.tsx` to convert roughly drawn straight lines, single-stroke arrows, circles/ellipses, and rectangles into editable geometric objects while preserving highlighter strokes and freehand undo. Verification: TypeScript, 5 `blackboardShapeRecognition.test.ts` unit tests, and LOC guard pass (live browser execution pending).

2026-12-08 — Added object-to-object alignment guides and snap-to-object edges/centers during drag, visible in Chromium after moving a second shape near the first. Verified guides render and snap positions update.

2026-12-08 — Audited the contextual property panel and selection behavior. The sidebar already switches between tool defaults and the current selection, exposing color, fill (when applicable), stroke width, dashed/solid style, opacity, and shape-only actions. Chromium inspection after drawing a rectangle confirmed 4 property sections plus selection handles and contextual controls. Reuse-first conclusion: this satisfies the contextual-properties request without new infrastructure; remaining refinement is a dedicated selection-only inspector on very narrow viewports.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Contextual properties — Consolidate object-specific controls into an inspector that changes according to selection. Give the canvas more usable space. Verified 2026-12-08 in Chromium after rectangle draw.
- [x] Shape recognition — Optionally convert roughly drawn circles, rectangles, arrows and straight lines into editable geometric objects.
- [x] Alignment assistance — Add visible object-alignment guides and snapping between objects, not merely snapping to the background grid. Verified object-to-object guide render in Chromium.
