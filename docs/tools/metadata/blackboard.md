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
