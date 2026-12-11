---
tool: website-builder
name: "Website Studio"
classification: utility
subject: "General"
route: /utilities/website-builder
priority: studio
review_status: implementation-audited-partial
last_substantive_review: 2026-12-11
maturity: experimental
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

## Architectural guardrails

- Editing overlays, selection outlines, toolbars, and insertion targets must not participate in document layout or change exported output.
- Canvas, preview, and export must render the same project structure and responsive rules.
- Prefer normal document flow, CSS Grid, and Flexbox over arbitrary absolute positioning.
- Keep editor operations deterministic, validated, serializable, and shared by canvas, layers, undo/redo, and future agents.
- Do not expose nonfunctional AI, responsive, or editor controls as if they work.

## Current implementation notes

The current editor uses a custom recursive `SiteNode` model with local project persistence and HTML export. It supports basic visual selection, inline text editing, a palette, and project undo/redo. The implementation is experimental: nested drag-and-drop, comprehensive responsive overrides, a robust layer tree, and AI-driven project mutations are not yet complete. The canvas/export layout parity and overlay behavior require browser regression coverage.
