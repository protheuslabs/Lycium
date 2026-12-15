---
tool: floor-plan-designer
name: "Floor Plan Designer"
classification: utility
subject: "General"
route: /utilities/floor-plan-designer
priority: expanded
review_status: reviewed
last_substantive_review: 2026-12-14
maturity: unassessed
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
| Perimeter openings and straight partitions | partial | Doors/windows are positioned on a selected side and partitions span the room; custom wall endpoints, connected multi-room topology, and editing opening offsets are not implemented. |
| Autosave and reopen | implemented | Versioned IndexedDB store in `floorPlanStorage.ts`. |
| Project import, JSON export, SVG export, print | implemented | Import validation caps input size and checks dimensions and wall-side bounds; browser E2E verifies the generated JSON. SVG color embedding and vector compatibility outside Lycium still need broader validation. |
| Zoom and directional pan controls | implemented | View controls are included and exercised in the browser workflow; drag-to-pan is not implemented. |
| Multi-room plans and furniture catalog | missing | One rectangular room is the current bounded workflow; these are required before claiming Floorplanner/RoomSketcher parity. |
| Construction accuracy and code compliance | intentionally excluded | No structural, accessibility, building-code, or permit validation. |

## Verification

Deterministic tests cover unit conversion, room area, snap placement, containment, presets, and invalid openings. `e2e/floor-plan-designer.spec.ts` verifies a dimensioned 8 × 4.5 m room, furniture, a door, a window, a partition, zoom/pan controls, IndexedDB persistence/reopen, JSON/SVG export, and desktop/mobile overflow. The full workflow passed in Chromium desktop, mobile Chrome, and Chromium audio-capture profiles. A separate mobile visual review exposed a narrow-container layout issue; container-query stacking was added, but the follow-up screenshot run timed out during local server navigation and is not claimed as visually reverified.

## Remaining limitations

- Openings are centered presets with fixed widths; they cannot yet be moved along a wall or resized.
- Partitions are single straight segments that span one room; they do not split room-area topology.
- Zoom and directional pan buttons are available; pointer drag-to-pan, multi-room support, 3D preview, imported plan underlay, and a furniture catalog are not implemented.
- Project storage is per-browser and local; export a copy before clearing browser data.
- No independent maturity rating is assigned.

## External references

- [Floorplanner Editor Guide](https://cdn.floorplanner.com/static/brochures/FloorplannerManualEN.pdf) — product workflow reference for exact dimensions and drawing.
- [RoomSketcher Browser Plan Guide](https://help.roomsketcher.com/hc/en-us/articles/40244952177437-How-Do-I-Draw-My-Floor-Plan-in-the-Browser) — browser workflow reference.
- [Sweet Home 3D license](https://www.sweethome3d.com/license/) — GPL reuse boundary; no code or assets copied.
- [Fabric.js pinned source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src) — existing MIT canvas dependency reviewed as an alternative.
