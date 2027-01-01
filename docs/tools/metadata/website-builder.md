---
tool: website-builder
name: "Website Studio"
classification: utility
subject: "General"
route: /utilities/website-builder
priority: studio
review_status: reviewed
last_substantive_review: 2027-01-01
maturity: unassessed
reference_minimum: 5
---

# Website Studio

## Product direction

Website Studio should combine three complementary interaction ideas:

- **Figma** for direct manipulation on a visual canvas: precise selection, contextual actions, parent/child navigation, and editing that preserves the underlying document structure.
- **Webflow** for responsive website construction: semantic document flow, CSS Grid and Flexbox, breakpoint-aware layouts, and viewport-specific preview/editing.
- **Base44** for AI-assisted creation: describe an outcome conversationally, review the proposed changes, and refine the result without surrendering direct manual control.

These are product references, not claims of feature parity or an instruction to copy proprietary UI. Website Studio's own project model and exported HTML/CSS remain authoritative. AI-generated changes must use the same validated operations as manual edits and remain reviewable and undoable.

## External references

- [Figma Design](https://www.figma.com/design/) — reference for canvas-first direct manipulation and contextual editing.
- [Webflow responsive breakpoints](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview) — reference for editing and previewing layouts across device breakpoints.
- [Base44 AI app builder](https://base44.com/ai-app-builder) — reference for conversational creation and iterative refinement.
- [GrapesJS Layers](https://grapesjs.com/docs/modules/Layers.html), [Style Manager](https://grapesjs.com/docs/modules/Style-manager.html), and [Storage](https://grapesjs.com/docs/modules/Storage.html) — candidates for the editor-engine evaluation; adoption requires a project-model, export, agent-editing, licensing, and React integration proof of concept.

- [Wix Studio](https://support.wix.com/en/article/studio-editor-managing-breakpoints) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Responsive breakpoint controls allow viewport-specific layout adjustment; benchmark visible active breakpoint and predictable inheritance across exported and previewed layouts.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

### Additional benchmarks — 2026-12-28

- [Framer responsive website builder](https://www.framer.com/solutions/responsive-website-builder/) — direct competitive/visual (designers and marketers): edit spacing, type and layout on a responsive canvas with desktop/tablet/phone breakpoints. Opportunity: inherited and overridden styles should be visibly distinct and previewed without changing the base layout. Hosted publishing/CMS are not current claims.
- [WordPress block editor list view](https://wordpress.org/documentation/article/list-view/) — workflow/interaction (content creators): expandable nested blocks, named actions, drag/drop, grouping and keyboard navigation. Use a coherent editable tree with parent/child movement, visible drop target, and focus restoration after structural edits; do not copy WordPress UI or embed its CMS.
- [Webstudio responsive design](https://docs.webstudio.is/university/foundations/responsive-design) — competitive/workflow (visual web designers): selectable breakpoints with inherited styles and simulated media conditions. [Documented static export](https://docs.webstudio.is/university/self-hosting/download) separates portable HTML/CSS/JS/images from hosted functionality; benchmark complete local asset and relative-link packaging. Documentation reviewed, no source or license reviewed for Webstudio.

## Architectural guardrails

- Editing overlays, selection outlines, toolbars, and insertion targets must not participate in document layout or change exported output.
- Canvas, preview, and export must render the same project structure and responsive rules.
- Prefer normal document flow, CSS Grid, and Flexbox over arbitrary absolute positioning.
- Keep editor operations deterministic, validated, serializable, and shared by canvas, layers, undo/redo, and future agents.
- Do not expose nonfunctional AI, responsive, or editor controls as if they work.

## Current implementation notes

The editor uses a custom recursive `SiteNode` model with IndexedDB project persistence (including migration from the former localStorage record), page selection, a layer list, direct text editing, a component palette, project undo/redo, HTML generation, and versioned JSON transfer. It remains an experimental website authoring tool; see current review and open quality findings for the unimplemented responsive, asset, and layer workflows.

## Current implementation review — 2026-12-14

- The public assistant composer and “AI development” mode were removed because they did not execute a site mutation. Site editing remains manual and deterministic; the project model's historical `aiInstructions` field is not represented as an operational AI feature.
- The template selector maps stable project template identifiers, and site settings edit the project name and existing design tokens. Saved-project hydration completes before storage writes are enabled.
- Projects are stored as validated records in IndexedDB. The former single localStorage project is migrated before its legacy key is removed. Saves are debounced and serialized so rapid edits coalesce and an older write cannot report the latest project as saved.
- Export site creates a ZIP containing compiled HTML for every page and a versioned editable project document. Export project downloads the versioned JSON separately; import validates format, page path safety, node kinds, nesting, design tokens, and size before replacing the active project.
- No functional AI control is exposed. The historical `aiInstructions` field is preserved for file compatibility, but is not presented as a connected generation feature.

## Design reference review — 2026-12-14

- **Product references:** Figma, Webflow, and Base44 links above are product/documentation references; no authenticated end-to-end workflow in those products was independently operated during this pass.
- **Implementation reference:** existing React/Fabric and project persistence infrastructure is reused; `fflate@0.8.3` (MIT) is already used in the repository and is now reused for multi-page site archives. No new dependency was added.
- **Observed Lycium friction:** export previously emitted only the selected page even though generated navigation linked across all project pages; project JSON could not be exported or safely restored through the UI.
- **Change:** package all page outputs plus the editable project in one ZIP and add standalone versioned project JSON import/export with structural and path validation; page navigation also resolves correctly from nested export directories.
- **Verification:** desktop Chromium and Pixel 7 browser coverage verifies template switching, site-name/token edits, four-page ZIP contents (including duplicate page names with unique export paths), project JSON roundtrip, IndexedDB persistence/reload, legacy migration, and horizontal overflow. The batch checklist records test results and the cold-compile timeout followed by passing warmed runs.
- **Remaining limitations:** custom responsive overrides and canvas/export parity, nested drag-and-drop behavior, authored image asset packaging, and multiple independent projects in the UI remain incomplete. No claim of Webflow/Figma parity is made.


## 2026-12-17 portfolio consolidation

Added mobile style overrides shared by canvas and exported CSS. Full nested drag/reparent parity remains unverified.


## 2026-12-28 focused workflow repairs

Existing Figma and Webflow references motivate stable page/document edits. An insertion target from a different page or removed node previously dropped the new element; selection and pending insertion reset on navigation, and invalid anchors fall back to a valid insertion. Added page rename without changing its stable export path. No new dependency, full responsive/nested interaction parity remains unverified.

Reused adequate dated references from this record and existing local model/UI primitives; bounded repairs only, no external source or dependency adoption. No maturity/score change. Targeted regression cases in `dec28-studios.spec.ts` and model checks in `dec28-studios.test.ts`; production verification pending the combined release.

## Reference enrichment — 2026-12-28

Reviewed first-party documentation and public product descriptions, not authenticated builders or hands-on benchmarking.


### Scope-based workflow comparison and next acceptance checks

Source audit at Lycium commit `26d690e1`: `websiteStudioModel.ts` implements versioned SiteNode projects, `compilePageHtml`, `compileWebsiteArchive` and `moveWebsiteNode`; `WebsiteBuilderUtility.tsx` renders the editor and `websiteStudioStorage.ts` handles local persistence. Mobile overrides were added December 17; stable page path and insertion fallback December 28. Existing tests include `websiteStudioModel.test.ts`, `e2e/website-studio.spec.ts` and `e2e/dec28-studios.spec.ts`. No tests ran in this reference-only audit; the production asset/preview parity finding remains open and quality record unevaluated.

| Rank | Workflow and benchmark | Lycium source state / acceptance check |
| --- | --- | --- |
| 1 | Edit responsive layout, then export (Framer, Webflow, Wix, Webstudio) | Mobile style overrides exist; prove desktop/mobile inheritance and override reset with a two-column page and text sizing. Compare editor, preview and extracted HTML at 390/768/1440 px, including no horizontal overflow and no editing overlays in export. |
| 2 | Select/reparent/reorder nested structure (WordPress, Figma, GrapesJS) | Model supports move operations; browser workflow incomplete/unverified. Move a block across nested parents by keyboard and pointer, preserve text/styles, reject cycles and apply undo/redo; focus remains on the logical selection after move. |
| 3 | Package a complete site locally (Webstudio, GrapesJS storage) | Multi-page archive and JSON already exist. Import a local image, use it on two nested page paths, export once, disconnect network, open all pages and verify image/link resolution; portable reimport preserves editability. |
| 4 | Reviewable agent-driven change (Base44, Framer) | No operational AI feature; continue deterministic validated model-first approach. An eventual assistant proposal must preview structural diff, require explicit apply, run same validation as manual edit, and undo atomically. Don't add pretend controls. |

## Open-Source Implementations

- **GrapesJS core 0.23.9** ([repository at 01b5e5495cd5f68fbe861343f1340b79a6a8617c](https://github.com/GrapesJS/grapesjs/tree/01b5e5495cd5f68fbe861343f1340b79a6a8617c), upstream commit 2026-12-23; source and license inspected 2026-12-28): [actual BSD-3-Clause license](https://github.com/GrapesJS/grapesjs/blob/01b5e5495cd5f68fbe861343f1340b79a6a8617c/LICENSE) permits commercial reuse with source/binary notice and disclaimer preservation, no endorsement using upstream names. Inspect `packages/core/src/dom_components/index.ts`, `device_manager/index.ts`, `style_manager/index.ts` and `storage_manager/index.ts` under `packages/core/src/`; tests in `packages/core/test/specs/dom_components/index.ts`, `style_manager/index.ts`, `storage_manager/index.ts` (same test prefix). Complete browser editor library and project-model integration candidate, not a direct adoption: dependencies include Backbone, CodeMirror 5, Underscore; exact transitive licenses/security, runtime weight, browser integration, accessibility, and compatibility with React, stable exported HTML and existing SiteNode schema are unresolved. Reference only; no source, plugins, themes, or assets copied and no fork. Keep existing deterministic model, local storage and fflate ZIP archive until a bounded POC demonstrates that adoption improves those workflows without losing existing editable projects. If a future adoption is approved, register reusable editor infrastructure and track pinned upstream releases/security; no synchronization needed now.

## 2027-01-01 focused workflow improvements

Two practical authoring improvements. Mobile canvas previously dropped inherited width/padding after clearing overrides and incorrectly collapsed an explicit mobile column count equal to desktop. Effective mobile styles now inherit cleared values and use the same default grid rule as compiled media CSS. Authors can duplicate an entire page for a variant: recursive IDs and export paths remain independent, existing content persists, page count validation still applies, and existing undo restores the original set. Existing Framer/Webstudio responsive and WordPress/GrapesJS structure references informed the bounded changes; no new source or dependency. Model and grouped browser cases target preview alignment and ZIP/page identity. No claim of complete breakpoint or external asset parity. Integrated browser/live verification pending; no maturity or score promotion.
