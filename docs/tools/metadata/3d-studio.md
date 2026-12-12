---
tool: 3d-studio
name: "3D Studio"
classification: utility
subject: "General"
route: /utilities/3d-studio
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-11
maturity: M1
---

# 3D Studio

## Product scope

3D Studio is Lycium's browser-local creative polygon modeling workspace: users create and arrange meshes, shape their geometry, set scene materials and lighting, and export reusable scene assets. It is not an engineering CAD system and does not promise manufacturing tolerances, exact surfaces, or a parametric feature history. Future CAD Studio must own an exact B-rep and feature model; the Three.js mesh can only be a viewport/export projection there.

## Competitive and technical review (2026-12-11)

This review used public product documentation, source repositories, and product pages. It did not include installation/licensed-account testing of each commercial desktop application. The browser checks below apply only to Lycium.

| Reference | Verified workflow or architectural lesson | Application to Lycium |
| --- | --- | --- |
| [Blender manual: Object/Edit Mode](https://docs.blender.org/manual/en/latest/scene_layout/object/editing/transform/introduction.html), [mesh transforms](https://docs.blender.org/manual/en/latest/modeling/meshes/editing/mesh/transform/basic.html) | Object mode edits the object transform; Edit mode edits selected vertices, edges, and faces; G/R/S work on components and gizmos. | Lycium now separates Object and mesh Edit modes and supports vertex/edge/face picking, selection transforms, and G/R/S object shortcuts. Blender's complete topology workflow remains far beyond this implementation. Blender is GPL-2.0-or-later; no Blender source or UI assets are copied. |
| [Three.js Editor](https://threejs.org/editor/), [Three.js editor source](https://github.com/mrdoob/three.js/tree/dev/editor) | A browser editor built on the same render engine is the closest implementation reference. Three.js also supplies the loaders, exporters, camera controls, and transform gizmo used here. | The editor was evaluated as a reuse candidate. Its integrated editor state/UI is not a drop-in for Lycium's independently validated, versioned scene contract and agent commands; adopting it would replace rather than compose with the app's document and React workspace boundaries. Reuse official Three.js components, not duplicate their geometry, camera, raycast, or export math. |
| [Spline editor UI](https://docs.spline.design/basics/understanding-splines-ui) | A persistent viewport is organized around a tool dock, nested searchable object tree, contextual properties, and a separate preview stage. | Keep the viewport dominant, use object insertion plus contextual outliner/inspector, and keep project and presentation concerns distinct. Spline's cloud collaboration, interactive runtime and rendering pipeline are not included. |
| [SketchUp trackpad controls](https://help.sketchup.com/en/trackpad-controls) | Orbit, pan and zoom mappings are input-device aware; trackpad gestures need explicit, predictable behavior. | Lycium uses Three.js OrbitControls plus TransformControls, with transform drag taking precedence and camera navigation retained on the viewport. Current browser verification covers mouse interaction; touch/trackpad gestures still need dedicated usability testing. |
| [Tinkercad Getting Started Guide](https://images.tinkercad.com/jl5ii4oqrdmc/4nMtGEJi53o3n7V2KJKG7a/0b1818fdecff4868bebc74ebeaf925cf/Tinkercad_Getting_Started_Guide_printable.pdf) | Direct shape placement, duplicate, align, group, hole/subtract, and export make primitive modeling accessible. | Keep primitive insertion and group operations discoverable. Lycium grouping currently organizes objects only; it does not claim to union or subtract geometry. |
| [Blockbench overview](https://blockbench.net/wiki/guides/blockbench-overview-tips/), [Microsoft Learn: Blockbench](https://learn.microsoft.com/en-us/minecraft/creator/documents/blockbench) | Viewport, side panels, mode tabs and outliner change with the task; edit/paint/animate are distinct modes. | Separate Object/Edit modes and keep Edit tools contextual. UV/paint/animation modes are future work rather than inert controls. |
| [Autodesk Maya Outliner](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Basics/files/GUID-4B9A9A3A-83C5-445A-95D5-64104BC47406.htm) | The Outliner is a hierarchical scene manager: expand/collapse, select, rename, reorder, and parent relationships link to viewport selection. | Lycium's nested Outliner supports selection, rename, visibility, collapse/expand, grouping, and sibling move controls. Direct drag reparenting is still missing. |
| [Cinema 4D quick start](https://help.maxon.net/c4d/2025/en-us/Content/html/CINEMA_4D_QUICKSTART.html), [Model and Object tools](https://help.maxon.net/c4d/2026/en-us/Content/html/5494.html?TocPath=Coordinates%7CModel%7C_____0) | Modeling and animation use related but distinct transform concepts; scenes combine objects, cameras, lights, materials, and rendering. | Maintain distinct geometry-edit and object-transform behavior. The current build is a model-editing foundation, not an animation or renderer parity claim. |
| [Womp docs](https://womp.com/docs/), [Womp pricing/capabilities](https://womp.com/pricing/) | Browser-first 3D creation includes modeling, materials, import/export, and a path to physical printing. | Browser-native use is relevant, but Lycium does not provide printing, Womp's materials, or its commercial cloud features. Public docs were reviewed; no Womp account workflow was operated. |
| [SOLIDWORKS Manager Pane](https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_management_panel.htm), [Fusion modeling modes](https://help.autodesk.com/view/fusion360/ENU/?contextId=ASM-DESIGN-MODELING-MODES), [Onshape](https://www.onshape.com/en/), [FreeCAD PartDesign Body](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_Body.md) | CAD design trees represent ordered, regenerable features and constrained parts, not just scene-object hierarchy. Fusion distinguishes parametric-history and direct modes; FreeCAD's Body contains ordered modeling features. | CAD needs a separate authoritative parametric model, constraints/sketches, feature regeneration and exact geometry. Do not derive CAD semantics from a 3D Studio mesh or group tree. |

### Engine and library decision

- **Chosen:** `three@0.187.0` and its official example modules (OrbitControls, TransformControls, GLTF/OBJ/STL loaders and exporters), with MIT license. They directly cover WebGL rendering, raycasting, navigation, gizmos and common interchange while leaving Lycium's serializable document authoritative.
- **React Three Fiber / Drei:** Maintained MIT-licensed React renderer and helpers ([R3F](https://github.com/pmndrs/react-three-fiber), [Drei](https://github.com/pmndrs/drei)). They were evaluated, but the existing workspace only needs a single imperative WebGL canvas. Adding a second scene reconciliation model would not replace the need for Lycium's validated commands or topology document.
- **Three.js Editor:** Strongest source candidate because it is built on Three.js and MIT-licensed. Its whole editor is not adopted: the current requirement is a validated serializable scene contract shared by React UI and headless agents, rather than an editor-local mutable document/UI subsystem. We reuse official Three.js primitives at the engine seam.
- **Babylon.js Inspector/Editor:** Strong reference for a scene explorer and contextual property grid ([Inspector](https://doc.babylonjs.com/toolsAndResources/inspectorv2/), [editor composition](https://editor.babylonjs.com/documentation/basics/composing-scene)). Switching engines now would require duplicating the selected Three.js import/export path and renderer integration without delivering a missing V1 workflow.
- **Mesh booleans:** [Manifold](https://github.com/elalish/manifold) (Apache-2.0, C++/JS/WASM) is a serious future mesh-boolean candidate. Its manifold-solid assumptions and WASM lifecycle/size need a bounded browser proof of concept before shipping. A grouped pair of meshes is not a boolean result.
- **CAD kernels:** [OpenCascade.js](https://ocjs.org/) ports OCCT to WASM, [Replicad](https://github.com/sgenoud/replicad) wraps it for browser code-CAD, and [brepjs](https://brepjs.dev/) offers exact B-rep modeling in TypeScript. Each needs careful evaluation of the kernel artifact's license, delivery size, API maturity, browser memory and STEP validation. None belongs in the creative mesh path.

## Current implementation

- `threeDStudioModel.ts` is the versioned `lycium-3d-scene` v1 document, schema validation, deterministic commands, topology representation, and `threeDStudioAgentApi`. It stores right-handed Y-up coordinates in meters. Three.js runtime objects are created from documents and are not authoritative.
- `threeDStudioRuntime.ts` owns the WebGL scene, camera, controls, ray selection, transforms, snapping and edit overlays. `ThreeDStudioViewport.tsx` lazy-loads it in the browser. `threeDStudioStorage.ts` persists validated scenes in IndexedDB. `threeDStudioInterchange.ts` adapts scene documents to native JSON, GLB/GLTF, OBJ and STL with import limits/warnings.
- The UI supports multiple local scenes, demo room, object insertion, cameras/lights, transforms, materials, selection, grouping, visibility, mesh Edit mode, selected vertex movement, face extrusion/subdivision/deletion, perspective/orthographic and six aligned views, undo/redo, autosave, import/export, and full workspace layout. It retains Lycium's shared topbar and full-bleed utility page.
- No experimental third-party topology or CAD library is bundled. Current face operations are limited to tested polygon data and are not a general manifold modeling kernel.

## Capability review

| Workflow | Status | Evidence or remaining user impact |
| --- | --- | --- |
| Real viewport, responsive resize, grid, axes, orbit/pan/zoom, perspective/orthographic and aligned views | implemented | `threeDStudioRuntime.ts`, `ThreeDStudioViewport.tsx`; Chromium E2E and basePath route. Touch and trackpad gesture quality remains to be reviewed. |
| Create independent primitive meshes, cameras and lights; edit primitive geometry and material | implemented | `threeDStudioModel.ts`, `ThreeDStudioWorkspace.tsx`; deterministic tests and browser flow. |
| Viewport ray-selection, multi-select, gizmo transforms, snapping, local/world, numeric fields | implemented | `threeDStudioRuntime.ts`; browser acceptance exercises transforms and scene picking. |
| Hierarchical outliner, rename, visibility, group, collapse/expand, sibling reordering, synchronized selection | implemented | `ThreeDStudioWorkspace.tsx`; sibling ordering is available through move-up/down controls and deterministic commands. Direct drag reparenting remains missing. |
| Mesh vertex/edge/face selection, selected-vertex movement, face extrusion/subdivision/deletion | implemented | `geometryToTopology` and commands in `threeDStudioModel.ts`; deterministic tests and browser extrusion round-trip. Operations are intentionally limited to supported polygon topology. |
| Bevel/inset and robust boolean union/subtraction | missing | Affects common modeling of hard-surface details and combined solids. Add only with topology/degenerate-case tests and a licensed engine evaluation. |
| Native local scenes, reload restoration, autosave, duplicate/delete and version validation | implemented | `threeDStudioStorage.ts`; IndexedDB browser acceptance and reload. Browser storage eviction/clearing still requires users to export portable backups. |
| GLTF/GLB, OBJ, STL, native format import/export | implemented | `threeDStudioInterchange.ts`; actual GLB export and re-import in a clean scene. Textures, arbitrary external GLTF URIs, MTL, rigged animations, and some multi-material metadata have documented limits/warnings. |
| Shared manual/agent deterministic operations with structured validation errors | partial | `threeDStudioAgentApi` shares validated scene commands. There is no public authenticated remote agent endpoint, persistence policy for remote use, or arbitrary code execution. |
| Browser static deployment, unsupported WebGL errors, runtime resource disposal | partial | Lazy route and renderer cleanup implemented; acceptance verifies the `/Lycium` base path, saved camera view, sibling order, and import/export under Chromium SwiftShader. WebGL context-loss recovery and Safari/Firefox hardware coverage remain. |
| Full rendering, UV/texture editing, animation, rigging, sculpting, physics | intentionally excluded | These are later creative capabilities in [expansion-backlog.md](../expansion-backlog.md), not fake controls in this V1 foundation. |
| CAD exact geometry / parametric modeling | intentionally excluded | Future CAD Studio must introduce a separate B-rep/feature document and use the mesh only as a display/export projection. |

## Design reference review

- **Primary:** Blender interaction semantics; secondary: Three.js Editor, Spline, Tinkercad. **Implementation:** Three.js plus official controls/loaders/exporters.
- **Dated sources:** Blender's [Object/Edit transform documentation](https://docs.blender.org/manual/en/latest/scene_layout/object/editing/transform/introduction.html), [Tinkercad guide](https://images.tinkercad.com/jl5ii4oqrdmc/4nMtGEJi53o3n7V2KJKG7a/0b1818fdecff4868bebc74ebeaf925cf/Tinkercad_Getting_Started_Guide_printable.pdf), [Spline interface documentation](https://docs.spline.design/basics/understanding-splines-ui), [Maya Outliner documentation](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Basics/files/GUID-4B9A9A3A-83C5-445A-95D5-64104BC47406.htm), and [Three.js MIT license](https://github.com/mrdoob/three.js/blob/dev/LICENSE), reviewed 2026-12-11. Public docs/product sites were accessible; commercial app sessions were not independently operated.
- **Observed Lycium friction before this pass:** the route was a Canvas2D cube/pyramid animation with no durable scene format, object inspector, true mesh edits, project library, or model interchange.
- **Prioritized changes made:** replace the demo with the WebGL workspace, establish document-command boundary, support real editable geometry and format adapters, persist browser-local scenes, and keep full viewport space.
- **Post-change verification (2026-12-11):** desktop Chromium E2E passed for the `/Lycium` route, toolbar hit targets, scene creation, transforms/material undo-redo, grouping/outliner, mesh selection and extrusion, native save/reload, camera-view persistence, GLB export/re-import, and zero page errors. Mobile Chromium passed the responsive canvas/sidebar check. Desktop dark-theme rendering passed. `threeDStudioModel.test.ts` passed 8/8; web typecheck and import-boundary guard passed. The isolated production build completed, including static generation of 242 pages. Build warnings were limited to existing `kokoro-js` and DuckDB dynamic-dependency warnings. No browser screenshots are retained as source assets.

## Competitive maturity assessment

- **Maturity:** M1 — a core create/edit/save/export path is now implemented and exercised in Chromium. This is not feature parity with Blender, Spline, Three.js Editor, Blockbench, or any CAD application.
- **Supported scope:** local creative polygon scenes; primitives; object transforms and materials; a bounded editable mesh subset; common interchange; deterministic agent operations.
- **Evidence:** model tests; 3D Studio browser test under the `/Lycium` base path; desktop light/dark; mobile layout; static production build. Cross-browser rendering, low-end hardware, touch modeling, and real-world large-file performance remain unmeasured.
- **Primary gaps:** topology robustness, bevel/inset/booleans, import/export fidelity for textures and complex GLTF assets, direct drag reparenting, tablet interaction, and public headless agent integration.
- **Differentiation opportunity:** education-ready structured 3D scenes and future agent-authored visual artifacts, with deterministic source documents and static-browser delivery. This advantage is prospective until course-authoring consumers prove it.
- **Next actions:** harden the supported mesh operation boundaries; add direct drag reparenting and save/export failure recovery; run Safari/Firefox and mobile-touch tests; evaluate Manifold only for boolean work; keep exact CAD feature modeling in a distinct product/schema.
- **Advancement condition:** M2 requires independent usability review, tested import/export round-trips across real assets, explicit unsupported-format feedback, accessibility review, and performance checks on ordinary student hardware. M3 or higher requires controlled workflow comparison against the selected creative-modeling products.

## External references

- [Blender manual — Object/Edit Mode transforms](https://docs.blender.org/manual/en/latest/scene_layout/object/editing/transform/introduction.html) and [mesh transforms](https://docs.blender.org/manual/en/latest/modeling/meshes/editing/mesh/transform/basic.html) — mode and transform references; reviewed 2026-12-11.
- [Three.js Editor](https://threejs.org/editor/) and [repository](https://github.com/mrdoob/three.js/tree/dev/editor) — browser editor and source reuse candidate; [MIT license](https://github.com/mrdoob/three.js/blob/dev/LICENSE); reviewed 2026-12-11.
- [Spline UI docs](https://docs.spline.design/basics/understanding-splines-ui) — public editor layout description; reviewed 2026-12-11.
- [SketchUp trackpad controls](https://help.sketchup.com/en/trackpad-controls) — navigation interaction reference; reviewed 2026-12-11.
- [Tinkercad Getting Started Guide](https://images.tinkercad.com/jl5ii4oqrdmc/4nMtGEJi53o3n7V2KJKG7a/0b1818fdecff4868bebc74ebeaf925cf/Tinkercad_Getting_Started_Guide_printable.pdf) — shape, group and align reference; reviewed 2026-12-11.
- [Blockbench overview](https://blockbench.net/wiki/guides/blockbench-overview-tips/) and [Microsoft Learn guide](https://learn.microsoft.com/en-us/minecraft/creator/documents/blockbench) — mode-specific interface and outliner; reviewed 2026-12-11.
- [Maya Outliner docs](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Basics/files/GUID-4B9A9A3A-83C5-445A-95D5-64104BC47406.htm) — hierarchical scene interactions; reviewed 2026-12-11.
- [Cinema 4D Quick Start](https://help.maxon.net/c4d/2025/en-us/Content/html/CINEMA_4D_QUICKSTART.html) — cameras, lighting, materials, navigation and polygon-modeling workflow; reviewed 2026-12-11.
- [Womp documentation](https://womp.com/docs/) — browser modeling and import/export reference; reviewed 2026-12-11.
- [React Three Fiber](https://github.com/pmndrs/react-three-fiber) and [Drei](https://github.com/pmndrs/drei) — MIT React renderer/helper candidates; evaluated 2026-12-11.
- [Babylon Inspector](https://doc.babylonjs.com/toolsAndResources/inspectorv2/) and [Babylon Editor scene composition](https://editor.babylonjs.com/documentation/basics/composing-scene) — scene explorer/property inspector reference; evaluated 2026-12-11.
- [Manifold](https://github.com/elalish/manifold) — Apache-2.0 mesh-solid/boolean candidate; deferred pending browser/WASM proof; reviewed 2026-12-11.
- [OpenCascade.js](https://ocjs.org/), [Replicad](https://github.com/sgenoud/replicad), and [brepjs](https://brepjs.dev/) — future browser exact-geometry CAD candidates; kernel/package licensing and runtime footprint require per-version verification; reviewed 2026-12-11.
- [SOLIDWORKS Manager Pane](https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_management_panel.htm), [Fusion modeling modes](https://help.autodesk.com/view/fusion360/ENU/?contextId=ASM-DESIGN-MODELING-MODES), [Onshape](https://www.onshape.com/en/), and [FreeCAD PartDesign Body](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_Body.md) — feature-history and exact-CAD architecture references; reviewed 2026-12-11.
