# Lycium 3D Framework Boundaries

Updated: 2026-12-12

## Purpose

Share viewport and interaction infrastructure across 3D applications while keeping each application's authoritative document and domain operations independent. 3D Studio is the first consumer, not the schema every future application must adopt.

## Current module boundaries

| Module | Owns | Must not own |
| --- | --- | --- |
| `threeDViewportFramework.ts` | Three.js WebGL renderer and scene lifecycle; perspective/orthographic camera; orbit and transform controls; standard-view navigation; framing; generic ray picking; resizing and renderer disposal. | React, 3D Studio document types, polygon topology, persistence, or application commands. |
| `threeDStudioTypes.ts` | Serializable `lycium-3d-scene` v1 contract, object/material records, supported geometry descriptions, and command/result unions. | Three.js runtime objects or UI state. |
| `threeDStudioGeometry.ts` | Primitive-to-topology conversion and bounded polygon mesh operations. | Viewport, storage, React, or CAD exact geometry. |
| `threeDStudioTransforms.ts` | Plain transform-node world matrices, hierarchy-root selection, world-preserving reparenting, degree/radian boundary conversion, and world-delta conversion. Rejects unrepresentable shear instead of silently changing the shape. | Studio persistence, rendering, or UI policy. |
| `threeDStudioModel.ts` | Document validation, deterministic scene commands, transactions, and the headless agent facade. Re-exports the public types and geometry helpers for compatibility. | WebGL lifecycle or React components. |
| `threeDStudioRuntime.ts` | The adapter from validated Studio documents to Three.js scene objects; mesh selection overlays, materials/lights, document reconciliation, and Studio-specific interaction callbacks. | Authoritative saved state. |
| `threeDStudioStorage.ts` / `threeDStudioInterchange.ts` | IndexedDB project persistence and import/export adapters. | Direct mutation of unrelated app documents. |
| `ThreeDStudioViewport.tsx` / workspace | Lazy browser mounting, controls and rendering UI, Studio panels, notices, undo integration, and user workflow. | A second geometry or transform implementation. |

### Dependency direction

```text
3D Studio React workspace
  -> Studio viewport adapter -> shared ThreeDViewportFramework
  -> validated scene model -> shared transform and polygon geometry helpers
  -> IndexedDB / interchange adapters

Future application React workspace
  -> its own viewport adapter -> shared ThreeDViewportFramework
  -> its own authoritative domain model and commands
```

The framework takes a canvas and camera options and exposes a Three.js scene plus viewport operations. An application owns what its selectable objects mean and supplies its own mapping from stable domain IDs to runtime objects. The current independent development consumer at `/dev/three-d-framework` demonstrates the framework without importing the 3D Studio document or model.

## Contracts and invariants

- Studio document coordinates are right-handed, Y-up, and expressed in meters.
- Stored object rotations are XYZ Euler angles in degrees. Runtime/interchange adapters convert to and from radians at their boundaries.
- Scene documents, validated commands, and stable IDs are authoritative. Three.js objects and selection helpers are disposable projections.
- Reparenting and group operations preserve world matrices when a transform can be represented as translation, Euler rotation, and scale. Operations that would require shear fail atomically with an actionable error.
- Multi-selection transforms operate on hierarchy roots, so selecting a parent and its child does not apply the same world delta twice.
- `ThreeDViewportFramework` contains no React or Studio schema imports. It must remain safe for Next static export and browser-only WebGL mounting.
- Future CAD uses a separate exact B-rep, constrained-sketch and parametric-feature document. 3D Studio meshes may be display/export tessellations only.
- Future animation adds time/keyframe semantics to an animation document or an explicitly versioned extension. It must not make passive lecture playback depend on a live authoring workspace.

## Implemented and verified in this pass

- Extracted the renderer, controls, framing, view transitions, picking, resize, and disposal into the shared viewport framework.
- Extracted scene types, primitive topology, and world-transform helpers from the Studio command/model module without changing the public scene format.
- Corrected degree/radian conversion, world-preserving nested grouping and reparenting, recursive subtree duplication, multi-selection across parents, nested edit-overlay placement, and orthographic viewport fitting.
- Reconciled existing runtime objects on document changes and dispose resources on object/geometry/material replacement or removal.
- Welded duplicate vertices during mesh interchange import and skip invalid degenerate faces with a warning. Binary STL root meshes are now traversed.
- Added a development-only independent viewport consumer and deterministic transform/interchange tests.

## Remaining shared-framework backlog

1. Extract selection mechanics behind an application-provided picking adapter: selection filters, hidden/locked policy, additive/subtractive selection, box/lasso selection, cycling, hover feedback, and stable ID mapping.
2. Add a typed interaction/transaction seam so a viewport gesture yields an intent/preview/commit lifecycle and each domain model decides whether it is valid. Preserve one undoable commit per completed drag.
3. Add configurable navigation presets and zoom-to-cursor; validate mouse, trackpad, and touch behavior on actual supported browsers.
4. Add application-provided snapping sources and feedback. Keep visual mesh snapping distinct from exact CAD geometric constraints.
5. Add unit presentation and measurement overlays with a declared source precision. Distinguish mesh estimates from exact-kernel measurements.
6. Add resize/context-loss and device-pixel-ratio recovery tests; record initialization, navigation frame rate, transform latency, and memory on representative student hardware.

## 3D Studio backlog

1. Direct vertex/edge/face transform gizmos; box selection; component-selection highlighting and x-ray controls.
2. Safe, accessible outliner drag reparenting; search/type filtering, lock state, context menu, and ungrouping.
3. Harden mesh operations with edge movement, connected selection, normal recalculation, hole filling, merge-by-distance, boundary-aware deletion, and grouped undo.
4. Before implementing inset/bevel/booleans, evaluate maintained topology libraries against real browser bundle size, worker/WASM use, license, memory, robustness, and import/export needs. Do not simulate a boolean with grouped meshes.
5. Versioned non-destructive modifiers, UVs/textures, scene cameras and spotlights, richer render settings, and animation only when actual educational consumers justify them.
6. Expand agent discoverability and schemas for implemented operations, then verify an end-to-end agent-authored scene using the same validated operations as the UI.

## CAD and animation guardrails

- **CAD:** begin with a separate exact-geometry document, constrained sketches, and regenerable features. Evaluate OpenCascade.js/Replicad/brepjs for license obligations, static delivery, STEP round-trip, and browser resources before committing. The shared viewport may display tessellations and provide navigation, picking, and gesture handling; it does not confer exact geometry or constraints.
- **Animation:** keep editing, timelines, and keyframes out of passive learner playback. Reuse viewport/frame primitives for animation authoring; publish deterministic, versioned artifacts suitable for the unified Lecture Player.
- **Scientific visualizations:** own domain data and validation. Supply a view adapter that maps stable domain IDs to runtime objects; never require Molecule Studio, Atom Studio, or a future domain tool to adopt the creative polygon scene as its source of truth.
