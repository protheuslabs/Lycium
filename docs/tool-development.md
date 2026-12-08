# Lycium tool development

Lycium distinguishes **studios** from **utilities** in the shared tool registry.

- A **studio** is a full workspace for sustained, domain-specific work (for example, Molecule Studio or Orvane). It owns its document model, editing surface, and workflow.
- A **utility** is a focused tool for a short task (for example, a calculator, converter, or element lookup). Utilities should open in the Quick Tools launcher without navigating away, and also have a standalone route for deeper use, direct links, and embedding.

Record new tool proposals in the [studio and utility backlog](tool-backlog.md).

Use the [software discovery source registry](software-discovery-sources.md) as an ongoing lead source for product opportunities, competitor references, and open-source implementation approaches. Discovery is not backlog approval: check for overlap, learner demand, differentiation, local feasibility, license, cost, and maintenance before scheduling work. Put dated, source-linked findings in the current tool's metadata or the relevant `TOOL-###` product specification; verify important claims against primary sources.

For the 50-product mini-SaaS initiative, use the [initiative roadmap](mini-saas-product-initiative.md) and its [individual product specifications](mini-saas/products/). These proposals extend or compose existing tools where overlap is documented. Do not add a product route merely because it appears in the backlog; implement only a bounded, verified user workflow with approved dependencies.

## Adding a utility

1. Implement the reusable interaction as a small React component in `apps/lycium-web/src/components/Utilities/`. Keep its deterministic domain logic in a UI-independent module and add focused unit tests.
2. Register it once in `utilityRegistry.tsx`: stable ID, title, concise description, subject, standalone route, icon, component, and any relevant studio recommendations.
3. Add the utility ID and `utilityStaticParams` support to the shared standalone utility route. The GitHub Pages export verifier reads the registry and checks that every registered utility has an exported route.
4. Add or update its representation in the Tools directory through `toolRegistry.ts`; the directory consumes registry entries rather than maintaining a second utility list.
5. Ensure the component works both inside the constrained Quick Tools popover and on the standalone page. Use existing Lycium design tokens, keyboard-accessible controls, visible validation, and responsive layouts.
6. Persist only user preferences and lightweight usage information in browser storage. Keep calculations local and deterministic, and do not persist sensitive input values by default.

The utility registry is the source of truth for IDs, standalone routes, launcher content, recommendations, and utility classification. Avoid adding one-off launcher lists or a generalized plugin system. Promote a utility to a studio only when it needs a durable domain document or a substantial editing workflow.

## Flexible tool presentation

Utility and studio describe product complexity, not a mandatory visual shell. Keep one source of truth for behavior and state while allowing a compact Quick Tools surface, a focused standalone utility, a denser multi-view workspace, or an embedded presentation to arrange the same capability differently. Choose layout from the actual task and available viewport. Avoid card-inside-card framing, repeated borders, and fixed maximum widths that make a substantial workspace feel like a small form. Preserve direct routes, keyboard access, mobile behavior, theme tokens, and embedding contracts when changing presentation.

For recurring quality work, use the [tool-improvement skill](../skills/tool-improvement/SKILL.md), [per-tool metadata](tools/metadata/README.md), and [continuous improvement checklist](tool-development-initiative-checklist.md). Select a bounded pilot from observed user friction, inspect the actual rendered interface, verify relevant popup/standalone/embed contexts, and record the outcome and remaining next action. Work through the catalog in priority order; do not perform a blanket redesign.

## Blackboard development backlog

Blackboard already stores editable strokes, shapes, arrows, text, and equations, with whiteboard, blackboard, grid, dot, and legacy plain backgrounds. Its embedded player can trace a newly introduced freehand stroke and reveal other new objects. Removal is immediate. The editor, export, and embedded reader already have native document paths to extend. See [native presentation transitions](course-production/native-presentation-transitions.md) and the [Blackboard authoring experiments](course-production/blackboard-authoring-experiments.md) for the starting point.

The entries below are proposed work, in dependency order. They belong to Blackboard and can be scheduled independently of the native chemistry tool batch.

| Phase | Backlog items | Completion evidence |
| --- | --- | --- |
| A. Materials and surfaces | Add deterministic whiteboard marker and granular chalk first, then pen, pencil, and translucent highlighter. Define optional dark blackboard, traditional green chalkboard, whiteboard, graph paper, engineering paper, and plain paper presets. Reuse equivalent presets and preserve the current appearance. Each preset suggests independently configurable ink and colors. Extend existing entrance behavior with a default fade where tracing is unavailable, and add a fade for removal. | Stable overlap, edges, and textures during resize, export, and replay. Existing documents retain their appearance. First load and editor history restore display settled states. |
| B. Native drawing transitions | Trace lines, then arrow shafts and heads, shape perimeters, underlines, circles, and highlighter sweeps. Extend existing stroke replay to ordered diagram construction. Add progressive erasing and smooth repositioning or property changes when interpolation is safe. Derive operations from changes to native object IDs and geometry. Use fade or instant fallbacks for images, embedded tools where supported, and incompatible changes. | The same document endpoints produce the same replay. Authors can override type, duration, timing, and easing or disable motion. Reduced motion, interruption, undo, and re-entry settle correctly. |
| C. Ordinary handwriting | Evaluate Tegaki, Hershey stroke fonts, Vara, SVG handwriting libraries, and single-line fonts or stroke-order datasets. Compare licenses, glyph coverage, readability, size, performance, and SVG/editor fit. Add selectable handwriting styles, stroke order, writing speed, and natural pauses. Use the materials from phase A, plus play, pause, resume, seek, replay, and cancellation. | Editable, selectable text remains in the document. Its handwriting rendering is deterministic, legible, and falls back cleanly for unsupported glyphs. |
| D. Mathematical and scientific handwriting | Reuse the existing math layout path for symbol placement wherever practical. Evaluate stroke coverage and human writing order for Greek letters, operators, fractions, radicals, powers, subscripts, superscripts, integrals, summations, matrices, formulas, and reaction arrows. Expand the reusable glyph set as needed. | Semantic formulas survive save, edit, and export. Logical writing order works for representative nested expressions and unsupported symbols retain readable output. |
| E. Instructional authoring and replay | Expose supported writing, math, underline, circle, arrow, erase, and material operations through the same code used by the editor. Integrate existing Slideshow sentence cues first, then verified timestamp and narration timing when available. Add deterministic state reconstruction and instructional benchmarks. Update the demonstration capability reference after verification. | An agent authors a representative derivation and annotated diagram, inspects the output, and can replay or seek without losing document state. Validate standalone and nested playback with transcript and reduced motion. |

Keep geometry, semantic content, material, style, animation, and instructional timing independent. Use stable IDs or reusable masks for textures so editing, save and restore, viewport changes, and export produce consistent results. Derive default animations from the instructional operation and object type. Use the same native objects and renderer for human and agent authoring, preserve undo/redo and iframe permissions, and check light and dark themes on desktop and mobile. Scope event timing to the existing lecture player and Blackboard renderer.
