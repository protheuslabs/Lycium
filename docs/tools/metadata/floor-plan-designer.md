---
tool: floor-plan-designer
name: "Floor Plan Designer"
classification: utility
subject: "General"
route: /utilities/floor-plan-designer
priority: expanded
review_status: reviewed
last_substantive_review: 2027-01-01
maturity: unassessed
reference_minimum: 5
---

# Floor Plan Designer

## User journey

Set an interior room's dimensions and measurement system, add wall openings and a partition, place and size furniture, arrange it on a snap grid, save/reopen the plan, and export a portable plan or SVG for printing.

This is a dimensioned 2D layout aid. It is not CAD, a construction document, code-compliance software, or a structural engineering tool.

## Baseline and changes

The earlier utility only let users drag generic rectangles. It now stores room width/depth, wall thickness, grid spacing, furniture footprints, wall-side door/window openings, and partition offsets in a versioned JSON model. Room area derives from interior dimensions in square meters and square feet. Furniture can be placed from measured presets, snapped while dragging, resized, rotated, and deleted. Projects save locally to IndexedDB, with validated JSON import/export, standalone SVG export, and browser print support.

## References and reuse review — 2026-12-14

- **Floorplanner** ([editor guide](https://cdn.floorplanner.com/static/brochures/FloorplannerManualEN.pdf), [personal product](https://floorplanner.com/personal)): exact room dimensions, wall drawing, and dimensional labels are useful task references. Its hosted commercial editor was not embedded or source-inspected.
- **RoomSketcher** ([browser workflow](https://help.roomsketcher.com/hc/en-us/articles/40244952177437-How-Do-I-Draw-My-Floor-Plan-in-the-Browser), [measurements](https://www.roomsketcher.com/features/pro-features/measurements/)): reference for browser-first wall/room drawing, doors/windows, and room area. We did not test a paid account or claim feature parity.
- **Sweet Home 3D** ([users guide](https://www.sweethome3d.com/users-guide/), [license](https://www.sweethome3d.com/license/)): its guide documents connected wall drawing, openings, furnishing, and dimension annotations. The application is GPL; no source, furniture model, texture, or catalog content was copied. Its Java application/MVC architecture is not a direct fit for this static React route.
- **Fabric.js 7.4.0** ([pinned source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src)): existing MIT dependency used by Vector Studio. It is available for canvas selection/export, but this implementation uses a typed metric document plus SVG projection; adopting Fabric object geometry would not supply room, wall-opening, or measurement semantics. No new dependency was added.

## Capability audit

| Capability | State | Evidence / limitation |
| --- | --- | --- |
| Metric room dimensions, unit conversion, wall thickness, grid, area | implemented | `floorPlanModel.ts`; square meters and square feet are derived from inside dimensions. |
| Furniture footprints, drag, resize, rotate, selection, deletion | implemented | `FloorPlanUtility.tsx`; furniture stays within the room when moved/resized; drag snaps to configured grid. |
| Perimeter openings and straight partitions | partial | Doors/windows can be selected and their width and wall offset edited with overlap and boundary validation; partitions span the room. Custom wall endpoints and connected multi-room topology are not implemented. |
| Autosave and reopen | implemented | Versioned IndexedDB store in `floorPlanStorage.ts`. |
| Project import, JSON export, SVG export, print | implemented | Import validation caps input size and checks dimensions and wall-side bounds; browser E2E verifies the generated JSON. SVG color embedding and vector compatibility outside Lycium still need broader validation. |
| Zoom and directional pan controls | implemented | View controls are included and exercised in the browser workflow; drag-to-pan is not implemented. |
| Multi-room plans and furniture catalog | missing | One rectangular room is the current bounded workflow; these are required before claiming Floorplanner/RoomSketcher parity. |
| Construction accuracy and code compliance | intentionally excluded | No structural, accessibility, building-code, or permit validation. |

## Verification

Deterministic tests cover unit conversion, room area, snap placement, containment, presets, invalid openings, and opening edit collisions (5 tests total). The desktop Playwright flow exercised opening position/width editing, persistence and JSON/SVG export; after completing those assertions, the local dev server stalled on the page reload step. Mobile Playwright startup similarly failed before completing the route. Direct mobile Chromium inspection loaded the route at 412 px with no document overflow and the selected-opening editing UI was reviewed in the desktop browser flow. The legacy test-server reload/navigation issue remains unresolved; this pass does not claim complete E2E persistence verification.

## Remaining limitations

- Opening width and offset are editable; multi-segment connected wall topology remains unsupported.
- Partitions are single straight segments that span one room; they do not split room-area topology.
- Zoom and directional pan buttons are available; pointer drag-to-pan, multi-room support, 3D preview, imported plan underlay, and a furniture catalog are not implemented.
- Project storage is per-browser and local; export a copy before clearing browser data.
- No independent maturity rating is assigned.

## Scoped improvement — 2026-12-15

- **Functionality:** Added editable opening offsets and widths with deterministic rejection of wall-boundary violations and overlaps.
- **UI:** Added a contextual opening inspector and selected-opening emphasis, showing units and how position is measured.
- **Evidence:** Focused model tests and TypeScript pass. Browser checks reached the new opening edit and export assertions; reload validation was blocked by the local Next dev server. Direct 412 px mobile browser render was inspected with no page-level horizontal overflow. Floorplanner, RoomSketcher, and Sweet Home 3D reference reviews remain as dated 2026-12-14 evidence; this change did not assert parity.

## Scoped improvement — 2026-12-15

- **Functionality:** Added selected-opening width and position editing. The document model rejects out-of-bounds and overlapping edits before they are saved.
- **UI:** Added a contextual opening inspector, selection highlight, and wall-origin guidance so users can see and edit the measured placement without interpreting raw object data.
- **Verification:** Added deterministic model and browser assertions. Model tests and targeted checks are the evidence for this pass; browser visual execution is pending unless recorded in the initiative checklist.

## External references

- [Floorplanner Editor Guide](https://cdn.floorplanner.com/static/brochures/FloorplannerManualEN.pdf) — product workflow reference for exact dimensions and drawing.
- [RoomSketcher Browser Plan Guide](https://help.roomsketcher.com/hc/en-us/articles/40244952177437-How-Do-I-Draw-My-Floor-Plan-in-the-Browser) — browser workflow reference.
- [Sweet Home 3D license](https://www.sweethome3d.com/license/) — GPL reuse boundary; no code or assets copied.
- [Fabric.js pinned source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src) — existing MIT canvas dependency reviewed as an alternative.

- [Sweet Home 3D floor-plan workflow](https://www.sweethome3d.com/blog/creating-3d-floor-plans-with-sweet-home-3d/) (competitive, 2026-12-27): walkthrough of drawing and furnishing a plan; assess a dimensioned wall/opening inspector and a room-aware placement workflow before expanding topology.
- [Planner 5D floor plan creator](https://planner5d.com/use/free-floor-plan-creator) (competitive/workflow, 2026-12-27): documents drawing walls, openings, dimension lines, and switching 2D/3D views; prioritize precise dimension annotations and stable edited geometry before any 3D view.
- [HomeByMe 2D floor-plan workflow](https://home.by.me/en/guide/how-to-draw-2d-floor-plan/) (competitive/workflow, 2026-12-27): documents room shapes, wall measurements, areas and doors/windows; improve per-wall dimension display and clear opening placement feedback.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

### Additional benchmarks — 2026-12-28

- [magicplan room drawing](https://help.magicplan.app/create-a-room-with-the-define-corners-feature) — competitive/workflow (renovators and space planners): corner-by-corner drawing, adjustable dimensions after completion and touch-first controls. [Its wall dimension workflow](https://help.magicplan.app/change-dimensions-of-your-floor-plan) describes locking measurements before other edits. Opportunity: interactive endpoint handles and dimension constraints before premium scanning capabilities.
- [LibreCAD](https://librecad.net/) — technical/workflow (precise 2D drafting): snaps, measured geometry, layers and dimension annotations with DXF/print/export. Benchmark exact geometry and readable dimensions, not the complete CAD editing feature set. Native desktop application; no source or assets reviewed here.
- [SketchUp measurement controls](https://help.sketchup.com/en/managing-units-measurement) — interaction/visual (designers who require precision): explicit model units, display precision, length snapping and dynamic dimension labels. Opportunity: maintain one metric geometry representation and independently format annotation values; the 3D modeling engine is beyond this tool's scope.
- [polygon-clipping](https://github.com/mfogel/polygon-clipping) — technical reference for footprint intersections and polygon union/difference (see pinned source review below); does not itself build a wall topology or enforce construction standards.

## 2026-12-17 portfolio consolidation

Added orthogonal wall segments, enclosed-region detection and area calculation. Segment entry uses coordinates in meters.

## 2026-12-27 focused workflow improvements

Room changes now validate furniture/opening/partition containment before updating the document, moving furniture only where existing dimensions fit. SVG export always includes the entire plan rather than the current zoom or pan crop. Existing typed model and SVG projection retained.

Quality dimensions: Reliability, data integrity, interoperability. Rotated footprint checks and arbitrary connected-room geometry remain open. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.

## Reference enrichment — 2026-12-28

First-party documentation/product pages reviewed; not hands-on or paid-product comparisons. Benchmark measured residential/interior 2D planning, not professional construction documents.


### Scope-based workflow comparison and next acceptance checks

Source audit at Lycium commit `26d690e1`: `floorPlanModel.ts`, `floorPlanRooms.ts` and `FloorPlanUtility.tsx` keep metric geometry separate from SVG projection. The December 17 orthogonal partition implementation uses bounded axis-aligned segments and coordinate-cell flood fill; it can calculate enclosed-region areas but does not create general connected wall topology. Tests are `floorPlanRooms.test.ts`, `floorPlanModel.test.ts`, and `e2e/dec27-design.spec.ts`; this source review did not rerun them. Quality record remains unevaluated.

| Rank | Workflow and benchmark | Lycium source state / acceptance check |
| --- | --- | --- |
| 1 | Draw and revise measured connected rooms (Floorplanner, magicplan, RoomSketcher) | Orthogonal partitions and area detection partially address the former single-room limitation. Split a 6 m × 4 m outline with a connected partition, edit endpoint via canvas or keyboard, show separate areas whose sum equals the outline; reject accidental gaps/zero-length edges and preserve save/reopen. |
| 2 | Precisely place and rotate objects/openings (magicplan, Sweet Home 3D) | Existing model has measured footprints and opening side/offset. Prove rotated corners and inter-object fit at non-right-angle rotations, reject invalid opening overlaps, show which measurement failed without destructive edits. |
| 3 | Print/export the whole plan with readable dimensions (LibreCAD, SketchUp) | Entire-plan SVG export exists despite pan/zoom. Compare visible wall lengths, labels and area on screen, SVG in independent viewer, and printable page; test mobile keyboard and pointer navigation. |
| 4 | Trace and calibrate an imported plan (magicplan) | Missing. Future local-only underlay; two known points establish scale, editable opacity/lock, export clearly separates the reference from measured geometry. No automatic measurement or engineering accuracy claim. |

## Open-Source Implementations

- **polygon-clipping 0.15.7**, [repository at 82b0ac2c35304bfea9cac24eabcbda32a808ee55](https://github.com/mfogel/polygon-clipping/tree/82b0ac2c35304bfea9cac24eabcbda32a808ee55) (upstream commit 2024-04-18, older maintenance snapshot; inspected 2026-12-28). [Actual MIT license](https://github.com/mfogel/polygon-clipping/blob/82b0ac2c35304bfea9cac24eabcbda32a808ee55/LICENSE.md) includes original Martinez author attribution; preserve both notices and license if redistributed. `src/operation.js`, `src/geom-in.js`, `src/geom-out.js` and `test/end-to-end.test.js` (including touching-boxes and vertical-intersection-rounding-error fixtures) illustrate polygon boolean operations. Browser-compatible JS, but robust-predicates/splaytree dependency and transitive license/security review, maintenance viability, numerical tolerances, worst-case geometry/performance remain unverified. Reference-only library candidate; do not use for open-line wall topology or claim it provides exact room semantics. Evaluate existing local model + SVC-08 first; no copy, fork, import or dependency adoption.
- Existing **Fabric.js 7.4.0** review at ce64f450bad811750cb5a75aa749fc1502c644be and Sweet Home 3D GPL review remain recorded above; the currently adopted Fabric canvas infrastructure belongs to other tools, not this SVG floor-plan model. No new attribution or upstream synchronization needed for this documentation-only pass; require review before any new adoption.

### Dec 29, 2026 — scoped workflow correction

Dimension settings: grid and wall thickness are now constrained to the canonical saved metric bounds, including feet conversion, so entering a value outside the importable range cannot produce an invalid saved plan. Existing Floorplanner and RoomSketcher measured-workflow references support this validation; typed metric model retained, no imported dependency. Browser test exercises invalid meters, valid feet and invalid feet; rotated footprint semantics remain a future review. No assessment score or maturity promotion.

## 2027-01-01 focused workflow improvements

Two bounded plan integrity gaps: fitting openings were rejected when the remaining gap started off-grid, and SVG exports cloned transient wall-drawing preview and selection marks. Opening placement now prefers valid grid-aligned locations but uses the exact earliest valid gap when necessary, preserving nonoverlap. Export removes transient editing marks while retaining committed walls, dimensions and furniture. Existing floor-plan design/export references guided these corrections; no new dependency or source adoption. Added model exact-fit tests and grouped browser fixtures for editable JSON and SVG output. Full building-code/collision fidelity is outside scope; integrated browser/live verification pending. No maturity or score promotion.
