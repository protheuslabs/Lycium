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

## 2026-12-17 portfolio consolidation

Added reusable master/instance groups with explicit synchronization and horizontal/vertical arrangement. Nested frames remain limited to grouped objects.
