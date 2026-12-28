---
tool: website-builder
name: "Website Studio"
classification: utility
subject: "General"
route: /utilities/website-builder
priority: studio
review_status: reviewed
last_substantive_review: 2026-12-28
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
