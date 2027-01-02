---
tool: vector-studio
name: "Vector Studio"
classification: utility
subject: "General"
route: /utilities/vector-studio
priority: studio
review_status: reviewed
last_substantive_review: 2026-12-27
maturity: unassessed
reference_minimum: 5
---

# Vector Studio

## User journey

Create a vector design from editable shapes or an SVG; select, transform, style, organize and save the objects; reopen the project; export a portable SVG or PNG. The application is a local vector editor, not an Illustrator replacement or a CAD/path-boolean system.

## Capability audit — 2026-12-14

| Capability | State | Evidence / next action |
| --- | --- | --- |
| Rectangle, ellipse, polygon, line, arrow, text and freehand creation | implemented | `VectorStudioUtility.tsx`; deterministic primitive document tests and browser acceptance in `e2e/vector-studio.spec.ts`. |
| Direct selection, multi-selection, drag, resize, rotation | implemented | Fabric.js interactive object canvas and standard controls; desktop and mobile viewport layout observed. |
| Pan and zoom | implemented | Wheel zoom, zoom controls, Space/Alt drag and Pan mode. |
| Fill, stroke, opacity and position | implemented | Contextual properties inspector. Width/height and path-node editing remain open. |
| Layers, ordering, grouping, duplication, deletion | partial | Layer list, stack controls, group/ungroup, duplicate and delete are implemented; keyboard and nested group behavior need browser review. |
| Undo and redo | implemented | Serialized document snapshots through Fabric canvas events; browser workflow covers add/undo/redo. |
| Local project creation, naming, IndexedDB autosave, reopen | implemented | Versioned `vectorStudioModel.ts` document contract and `vectorStudioStorage.ts`; production browser test reloads and verifies persisted objects. |
| SVG import and export | partial | SVG input is sanitized with the existing DOMPurify dependency and parsed by Fabric; external linked assets, filters and unsupported SVG features may not round-trip. Verify with varied real SVG fixtures. |
| PNG export | implemented | Fabric canvas raster export at 2×. Browser test should verify generated image bytes before release sign-off. |
| Grid snapping | partial | 10-unit movement snapping exists; visible guides, object-to-object snapping and snap settings are not implemented. |
| Freehand and path editing | partial | Freehand paths can be created; Bézier control-point editing is not implemented. |
| Light/dark themes and mobile | partial | The editor uses Lycium theme tokens and a compact mobile inspector; production browser checks pass at desktop and 390px mobile widths without document overflow. Broader dark-theme and touch-gesture review remains open. |

## Design and implementation reference review — 2026-12-14

- **Primary product reference: Figma Design** ([product](https://www.figma.com/design/)). The existing implementation was only a three-shape SVG demo, with no editor hierarchy, direct manipulation, history, or persistence. Figma's authenticated design workspace was not used to complete a task in this pass; this link is a workflow benchmark, not observed parity evidence.
- **Open vector reference: Inkscape** ([learning resources](https://inkscape.org/learn/)). Inkscape is a desktop application and was not installed in the browser environment; actual desktop interaction remains unverified. Its SVG import/export and path editing are a capability benchmark, not a parity claim.
- **Open design reference: Penpot** ([user guide](https://help.penpot.app/user-guide/)). Documentation was reviewed for vector, layers, and file workflows; a live design workflow was not independently tested.
- **Implementation dependency: Fabric.js 7.4.0** ([tagged source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src), [releases](https://github.com/fabricjs/fabric.js/releases)). Exact npm package `fabric@7.4.0`, commit `ce64f450bad811750cb5a75aa749fc1502c644be`, MIT license. Lycium consumes its browser canvas object model, built-in selection/transforms, object serialization, freehand brush, and SVG parser/exporter. Relevant upstream source: `src/canvas/Canvas.ts`, `src/shapes/Object/InteractiveObject.ts`, `src/brushes/PencilBrush.ts`, `src/parser/`, and `src/util/misc/groupSVGElements.ts`. No upstream source was copied. npm reports 22,222,881 unpacked bytes for the full package, including non-browser files; production client-chunk impact still needs measurement. The browser package is dynamically imported only when Vector Studio mounts. Upstream release notes include SVG security fixes; keep Fabric pinned and review security updates before upgrades.
- **Document reference: SVG 2** ([W3C specification](https://www.w3.org/TR/SVG2/)). This defines an interoperability target; it does not imply complete SVG 2 round-trip support.

## Open-source implementation decision

Fabric was selected over custom canvas selection/transform code because the required product already needs direct object manipulation, selection boxes, scaling/rotation handles, freehand paths, serialization, SVG import, and SVG export. UI Designer now reuses the same Fabric editor, project persistence, object selection and transform controls through a separate document kind and component-focused toolbar. `@xyflow/react` remains dedicated to graph editors. Konva and Paper.js remain alternatives, but this pass introduced no new canvas dependency or generalized editor abstraction.

## Remaining limitations and next work

- Add visible guides, alignment/distribution, canvas artboard sizing, and width/height fields.
- Verify SVG import security and output with malformed, linked-image, text, gradient, and filter fixtures; record unsupported constructs.
- Add touch selection checks, dark-mode review, and PNG export byte validation.
- Consider IndexedDB project duplication/deletion only with a clear user workflow and recoverable project list.
- Implement Bézier node editing only after validating user demand and an appropriate path-editing implementation.
- Measure production route chunk size and load time before promoting Fabric to a shared dependency.

## External references

- [Figma Design](https://www.figma.com/design/) — direct vector editing product benchmark; authenticated workflow not tested.
- [Inkscape learning resources](https://inkscape.org/learn/) — SVG/path workflow reference; desktop application not run in this environment.
- [Penpot user guide](https://help.penpot.app/user-guide/) — open design workflow documentation; live interaction not tested.
- [Fabric.js 7.4.0 source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src) — MIT browser canvas editing implementation, imported as a pinned dependency.
- [W3C SVG 2 specification](https://www.w3.org/TR/SVG2/) — vector import/export interoperability reference.

- [Adobe Illustrator paths](https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/modify-paths/adjust-path-segments.html) — **competitive/interaction, reviewed 2026-12-27 via first-party documentation/public product page.** Direct Selection targets anchors and segments; evaluate precise keyboard nudging and clear anchor-versus-object selection.

### Additional focused editor benchmarks — 2026-12-28

- [Linearity Curve editing tools](https://www.linearity.io/academy/curve/mac/user-guide/vector-editing/editing-tools/) — **competitive/interaction**, vector illustrators: distinguish shape selection from anchor/node selection, visibly mark node types and handles, and explicitly change path closure. Its native desktop/tablet workflows are interaction references rather than browser capability proof.
- [Vectr editor](https://vectr.com/about) — **direct competitive/workflow**, beginner and everyday vector creators: accessible shape, path and text creation, saving and portable SVG/PNG/JPG output. Compare the time and discoverability of creating a small logo, editing it, and exporting a clean artifact; cloud collaboration and AI functions are not mandatory for this local editor.

### Prioritized comparative workflow checks

Source inspection at main `26d690e`; December 17 history and current code expose path editing, path closure and grid spacing, superseding the initial December 14 inventory on those controls. Their presence is not verification of general Bézier support. Keep the existing pinned Fabric implementation and `SVC-08` shared canvas boundary; no additional dependency or source adoption warranted from this review.

1. **Essential editable SVG workflow (Vectr/Inkscape/SVG 2):** Import a synthetic SVG with nested transforms, a curved path, editable text, safe fill/stroke and an unsupported feature. Use `VectorStudioUtility.tsx` import sanitizer and Fabric serializer; assert the sanitized supported shape is editable, external or unsafe content is never executed/fetched, and unsupported/skipped content is communicated rather than claiming full fidelity. Export SVG, reimport in a clean project and verify representative geometry, order and style. Validate downloaded PNG dimensions and bytes against declared 2× export. Extend `vectorStudioModel.test.ts` and `vector-studio.spec.ts`.
2. **Common direct manipulation (Linearity/Illustrator):** Compare selecting a freehand/imported curve, entering node mode, moving one anchor, toggling closure and leaving node mode. Confirm transform handles return, untouched points retain position, and undo/reload recover the expected path geometry. At mobile widths verify the node versus object selection state and touch targets remain clear; test nested transforms before attempting generalized Bézier features.
3. **Workflow polish (Penpot/Figma/Vectr):** Create three named objects, group, change order and grid spacing, drag/duplicate, save and reopen. Verify group/child identity and ordering, Ctrl/Cmd shortcuts only apply in canvas context, controls remain available at 390px and zoomed desktop, and SVG/PNG export reflects the authored composition rather than viewport zoom. Prioritize practical alignment/distribution or visible guides only after measuring friction.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2026-12-17 portfolio consolidation

Added path-node controls, closure and configurable snapping using existing Fabric 7.4 controls.

## 2026-12-27 focused workflow improvements

Layer name inspector makes object names editable and persisted/exported through Fabric serialization; keyboard handler no longer consumes Space on focused buttons/links or shortcuts while editing a select. Existing Fabric dependency retained.

Quality dimensions: Usability and accessibility. No new claims about path controls, multi-selection naming or external SVG fidelity. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.

### Dec 29, 2026 — scoped workflow correction

Editable import integrity: reject malformed snapshots without object arrays and SVG without any editable objects, rather than reporting successful empty imports. Import also clears redo history so an edit from another document cannot be restored into the newly opened file, and the new project appears in the saved picker. Existing Fabric pinned source and Figma/Inkscape import/edit references retained; no dependency change. Deterministic validation tests passed; browser scenarios prepared for invalid files and cross-project redo. Broader Fabric unsupported SVG behavior remains unverified. No assessment score or maturity promotion.


## 2027-01-02 focused workflow pass

One shared workflow reliability repair: before switching, creating, or importing a project, capture the current Fabric canvas and flush queued saves. Previously the debounced save could capture another design or make the edited project vanish from saved-project selection. Figma/Penpot design-document workflow and existing Fabric serializer/storage remain the reference and implementation. Same code also serves UI Designer; count once. Browser regression creates a second design immediately after edits, returns to the first and checks its exported objects.

Reference coverage reused from the dated preceding reviews; no upstream source newly adopted or independent competitor parity asserted. Verification: jan2StudioModel.test.ts and/or e2e/jan2-studios.spec.ts; integrated and production verification pending. No quality score or maturity promotion.
