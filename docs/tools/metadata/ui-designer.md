---
tool: ui-designer
name: "UI Designer"
classification: utility
subject: "General"
route: /utilities/ui-designer
priority: studio
review_status: reviewed
last_substantive_review: 2026-12-14
maturity: unassessed
reference_minimum: 5
---

# UI Designer

## User journey

Create interface mockups on desktop, tablet, and mobile artboards; add and directly transform common interface components; edit their text and appearance; save and reopen the project; export a portable project, SVG, or PNG.

## Implementation decisions

UI Designer now uses the existing `VectorStudioUtility` editor in a separate `kind: "ui"` document namespace. It reuses Fabric.js selection, transforms, grouping, object serialization, IndexedDB persistence, undo/redo, and SVG/PNG export instead of maintaining a second pointer-interaction canvas. Existing Vector Studio records without a kind continue to resolve as `vector` and stay hidden from the UI project picker.

The first UI-specific release provides desktop (1280×800), tablet (768×1024), and mobile (375×812) artboard frames plus heading, button, input, card, and image-placeholder components. Selected component text and surface color can be edited in the property inspector. Responsive constraints, reusable component instances, auto layout, and multi-frame responsive linking are not implemented.

## Open-source implementation reference

- [Fabric.js 7.4.0 pinned source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src) — MIT; exact upstream and licensing review is recorded in [Vector Studio metadata](vector-studio.md). Reused directly through the already installed package; no UI Designer-specific canvas dependency or upstream code copy was added.
- [Penpot user guide](https://help.penpot.app/user-guide/) — open design workflow reference documented in Vector Studio metadata. This implementation pass did not independently perform a live Penpot design task or claim parity.
- [Figma Design](https://www.figma.com/design/) — product-category reference; authenticated editing workflow was not tested.

## Remaining limitations

- Screens are independent artboards in one Fabric canvas; there is no responsive constraint system linking corresponding elements across breakpoints.
- Component instances and auto layout are not implemented.
- SVG/PNG export inherits the canvas and asset limits recorded in Vector Studio metadata; PNG export bytes still need explicit browser validation.
- The quality profile remains unevaluated; implementation and rendering evidence is not a competitive maturity score.

## Design reference review — 2026-12-14

- **Primary product reference:** Figma Design, https://www.figma.com/design/ — inspected as a product category reference only; authenticated live editing was not available for direct interaction verification.
- **Implementation reference:** Fabric.js 7.4.0 pinned source above; MIT license and revision are recorded in Vector Studio metadata.
- **Observed Lycium friction:** the former standalone utility had a minimal, mouse-only mockup surface without saved device frames or a general selection/property workflow.
- **Change:** reuse the production vector canvas, selection controls, project namespace, autosave, and exporters; add desktop, tablet, and mobile frames with editable common UI components.
- **Verification:** `e2e/ui-designer.spec.ts` exercises the mobile frame, component text editing, JSON export, IndexedDB record, reload persistence, and viewport overflow in desktop Chromium and Pixel 7 projects. Captures were inspected for both projects; this tool’s workflow is unchanged by the Website Studio export additions.

## External references

- [Fabric.js 7.4.0 source](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src) — MIT canvas implementation shared with Vector Studio.
- [Penpot user guide](https://help.penpot.app/user-guide/) — open-source product documentation reference; live product interaction was not independently reviewed in this pass.
- [Figma Design](https://www.figma.com/design/) — product reference, not a parity claim.

- [Sketch](https://www.sketch.com/blog/create-symbols-sketch/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Reusable symbols support common UI elements; benchmark predictable master/instance update and override behavior.
- [Adobe XD](https://helpx.adobe.com/xd/desktop/introduction/workspace-basics.html) — **visual/interaction, reviewed 2026-12-27 via first-party documentation/public product page.** Canvas, toolbar, layers, assets and property inspector separate design controls; compare discoverable selection actions and contextual inspector layout.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

- [Balsamiq quick search](https://balsamiq.com/support/creating-and-editing/editor-overview/search/) — **competitive/interaction**; product teams build low-fidelity mockups by searching UI elements and inserting with keyboard or mouse. Benchmark searchable component insertion and focus return.
- [Pencil components and instances](https://docs.pencil.dev/design-systems/components) — **competitive/workflow**; design-system authors work with component origins, reusable instances and variables. Benchmark visible master/instance relationships and preserved instance overrides rather than an implicit destructive synchronization.
- [Framer scalable design](https://www.framer.com/help/articles/setting-up-your-framer-site-for-scale/) — **workflow/interaction**; web designers use adaptive stacks, breakpoints, reusable components and style variants. Benchmark gap, padding and flexible sizing in artboards instead of merely placing fixed objects.
- [Webflow breakpoint overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview) — **workflow/visual**; responsive web creators view and adjust the same content across widths, with documented style cascade. Benchmark linked responsive previews and explicit per-width overrides, not website publishing.


New references reviewed on 2026-12-28 from first-party documentation and public product materials only. No authenticated comparative operation, performance measurement, or production verification was performed; these are proposed acceptance targets, not verified capabilities. Existing evidence and ratings are unchanged.

## Competitive workflow gaps and next development targets — 2026-12-28

Source review revises the historical limitations above without replacing them: `VectorStudioUtility.tsx` now records `componentKey` / `componentRole` in serialization, clones master groups and explicitly synchronizes instances while preserving position and transform. The inspector exposes frame child movement and master/instance actions. These are not full component overrides, responsive constraints or a layout engine. `vectorStudioModel.ts`, `vectorStudioStorage.ts`, and the shared canvas primitive remain the base; the route has desktop/mobile browser tests documented above, not rerun here.

1. **P1 trustworthy artifact output (Figma / Penpot):** build a mobile sign-in artboard with heading, input and button. Export SVG and PNG; decode each downloaded artifact and verify intended frame bounds, nonempty content, labels/colors and no neighboring artboard objects. Clear output options and test reload + JSON import.
2. **P2 efficient component authoring (Balsamiq / Pencil / Sketch):** insert components through a focused search, define a master and two instances, edit one instance's label, update the master and synchronize. Verify master linkage, unaffected overridden label and instance transform, undo/reload survival, and a clear reset-override action.
3. **P3 layout refinement (Framer / Webflow / [Penpot flexible layouts](https://help.penpot.app/user-guide/designing/flexible-layouts/)):** model padding, gap and row/column sizing for a component containing long text. Test at two frame widths and after adding a child, with no overlap/clipping. Start with explicit layout controls before promising whole-project breakpoint propagation.

## Open-Source Implementations — 2026-12-28

- **Existing direct dependency:** [fabric.js at ce64f450](https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be), `fabric@7.4.0`, MIT according to the existing pinned review in [Vector Studio metadata](vector-studio.md). Preserve copyright/permission notices. Relevant source locations already documented there include `src/canvas/Canvas.ts`, `src/shapes/Object/InteractiveObject.ts`, `src/parser/`; use supported APIs rather than copy internals. Candidate additional inspection: Group/ActiveSelection and layout-management tests in the upstream tree, not independently retrieved or executed in this pass. Existing local coverage: `vectorStudioModel.test.ts`, `e2e/ui-designer.spec.ts`, `e2e/vector-studio.spec.ts`. Fabric remains shared and browser-loaded on demand; full transitive/optional-dependency license and vulnerability audit is not established in this pass, so no new adoption or upgrade is approved. Continue watching release/security notes and measuring production route cost.
- **Reference-only alternatives:** Penpot's documented CSS-like flex/grid and variants, Pencil's reusable design-system workflow, and Framer/Webflow's adaptive layout patterns are useful for behavior design. No fork, copied source, imported asset set or dependency is proposed; repository revision, actual license/dependency obligations and module-level compatibility must be resolved before considering any code reuse. Prefer extending the existing shared primitive if bounded tests justify it; no duplicate editor engine.


## 2026-12-17 portfolio consolidation

Added reusable master/instance groups with explicit synchronization and horizontal/vertical arrangement. Nested frames remain limited to grouped objects.

### Dec 29, 2026 — scoped workflow correction

Shared vector editor inherits import validation and project-local redo reset; see Vector Studio Dec 29. No new count or maturity promotion. No assessment score or maturity promotion.


## 2027-01-02 focused workflow pass

Inherits the shared Vector Studio project-transition pending-save repair, covered by separate UI Designer browser replay; counted once under Vector Studio. Existing Fabric direct dependency and reference workflow retained.

Reference coverage reused from the dated preceding reviews; no upstream source newly adopted or independent competitor parity asserted. Verification: jan2StudioModel.test.ts and/or e2e/jan2-studios.spec.ts; integrated and production verification pending. No quality score or maturity promotion.
