# Lycium tool development

Lycium distinguishes **studios** from **utilities** in the shared tool registry.

- A **studio** is a full workspace for sustained, domain-specific work (for example, Molecule Studio or Orvane). It owns its document model, editing surface, and workflow.
- A **utility** is a focused tool for a short task (for example, a calculator, converter, or element lookup). Utilities should open in the Quick Tools launcher without navigating away, and also have a standalone route for deeper use, direct links, and embedding.

Record new tool proposals in the [studio and utility backlog](tool-backlog.md).

Before implementing a new tool, major feature, or foundational subsystem, complete the [open-source-first preflight](open-source-first-development.md). Evaluate full applications as well as libraries; record the decision in the existing tool spec or PR.

Use the [software discovery source registry](software-discovery-sources.md) as an ongoing lead source for product opportunities, competitor references, and open-source implementation approaches. Discovery is not backlog approval: check for overlap, learner demand, differentiation, local feasibility, license, cost, and maintenance before scheduling work. Put dated, source-linked findings in the current tool's metadata or the relevant `TOOL-###` product specification; verify important claims against primary sources.

## Competitive maturity standard

Lycium's long-term objective is for core tools to become credible alternatives to dedicated products in their defined scope. Use the existing per-tool metadata and recurring improvement workflow; do not create a second tracking system or infer maturity from deployment, feature count, or passing tests.

Use these maturity levels only after reviewing real functionality and the user experience:

- **M0 Proposed** — scope is proposed; a usable product workflow is not implemented.
- **M1 Functional** — the primary workflow works, but the tool is not yet independently useful or dependable enough for regular use.
- **M2 Independently useful** — users can complete a meaningful task without relying on another Lycium product; important polish or reliability gaps remain.
- **M3 Polished and reliable** — core workflows, output quality, accessibility, responsive layout, and failure handling are verified for the stated scope.
- **M4 Competitive** — evidence shows the defined workflows and outcomes are credible against established dedicated software; major capability, usability, performance, and reliability gaps are closed or intentionally differentiated.
- **M5 Leading in scope** — repeated comparative evidence demonstrates a leading outcome in a clearly bounded product scope.

For core tools, metadata should record primary and secondary references, scope and core workflows, a capability comparison, the maturity level **or `unassessed`**, evidence and review date, capability/UX/performance gaps, differentiation, prioritized work, and the conditions for the next level. `unassessed` is required until an actual implementation and rendered experience have been reviewed. Keep comparisons source-linked and dated; label unverified details and time-sensitive restrictions. Each improvement pass should choose a consequential gap that advances the next maturity condition, then record actual verification and remaining limits.

## Application publication and quality-gated visibility

Application registration and public discovery are separate concerns. Keep every registered application available in the development catalog; choose a publication status independently: **Incubating**, **Experimental**, **Beta**, **Published**, or **Featured**. New applications start as `Incubating`. Existing unclassified applications retain their current public visibility until a human review explicitly changes their status; missing assessment data is not grounds to withdraw an established route or its data.

Reuse the M0-M5 competitive maturity assessment above; do not introduce a numeric quality score or let a self-assigned rating control publication. A release assessment must be dated, human-reviewed, and evidence-linked across functionality, reliability, visual polish, accessibility, mobile usability, performance, privacy, and security. Record unresolved critical defects explicitly; any critical defect blocks all public discovery, regardless of maturity or aggregate rating.

`apps/lycium-web/src/releaseVisibility.ts` is the runtime policy source. Its `APPLICATION_VISIBILITY_THRESHOLDS` configures minimum status and maturity independently for the Tools page, search, recommendations, navigation, and experimental catalog. The development surface is unconditional and is for development use, not access control. A reviewer may use `getPublicationRecommendation` to receive a proposed next status and evidence gaps. Recommendations always require human approval and never mutate publication metadata automatically. Visibility filtering is discovery behavior only; it is not route authorization.

When registering a new application, add an explicit entry to `APPLICATION_RELEASE_METADATA` with `status: "Incubating"`; do not rely on the compatibility fallback for existing unclassified entries. Promote through status changes only after the evidence and maturity criteria meet the configured surface threshold. Preserve established URLs and persisted application data through every status change.

## Reference-first product and visual review

Follow the [reference adequacy and lifecycle standard](tools/metadata/README.md#reference-adequacy-and-lifecycle) on each regular tool improvement pass. Deprecated/frozen tools are not feature-development candidates; do not infer a maturity score from lifecycle. Code Studio is frozen in favor of Runium, with existing projects and routes preserved.

Before a substantial tool redesign, choose a primary product reference for the same user workflow, a secondary reference when useful, and an implementation reference only when a code/library decision is involved. Inspect current first-party documentation and, where accessible, the actual rendered interface while completing a representative workflow; a marketing page or screenshot alone is not interaction evidence. Record the review date, URLs, access limits, observed layout and control patterns, desktop/mobile behavior, and the specific Lycium gap in that tool's existing metadata or `TOOL-###` spec. Use screenshots only when they are actually captured and retained; never invent their location or imply a reference was tested when it was inaccessible.

Translate useful patterns to Lycium's workflow and design tokens without copying branding, proprietary code, or assets. Review standalone, Quick Tools, and embedded surfaces separately where applicable. Make a bounded change, inspect the resulting populated/active state at relevant desktop/mobile sizes and themes, and do one refinement pass if the concrete target remains unmet. Record what changed, evidence actually checked, limitations, and the next prioritized gap. Keep layout decisions grounded in the task: avoid nested framing, oversized type, excessive copy, or controls that obscure active work when the current render shows that cost. Do not redesign the catalog in one batch or mark a tool mature from visual polish alone.

Initial competitive references are hypotheses to verify through the discovery workflow: Text-to-Speech (Speechify, ElevenLabs, NaturalReader), Speech-to-Text (TurboScribe, Otter, Descript), Orvane (Desmos, GeoGebra), Flashcards (Quizlet, Anki), Blackboard (Excalidraw, Miro, tldraw), Slideshow (PowerPoint, Google Slides, Gamma), Molecule Studio (MolView, Avogadro), Practice Studio (ALEKS, MyLab, Khan Academy), Task Manager (Todoist, TickTick), Concept Map (XMind, MindMeister), and Notebook (Notion, OneNote, Obsidian). Do not treat this list as endorsement, feature parity, or a requirement to copy these products.

For speech specifically, keep production and reading workflows distinct where that improves usability. Evaluate neural voice quality, model choice and hardware fit, document import/OCR, synchronized reading, history/bookmarks, long-form editing, multi-voice production, export, offline availability, accessibility, and cross-tool handoffs against actual user journeys. Place each capability in Speech Studio, Library Reader, compact Speech Reader, or an existing product according to its workflow.

For the 50-product mini-SaaS initiative, use the [initiative roadmap](mini-saas-product-initiative.md) and its [individual product specifications](mini-saas/products/). These proposals extend or compose existing tools where overlap is documented. Do not add a product route merely because it appears in the backlog; implement only a bounded, verified user workflow with approved dependencies.

## Educational workflow coverage

The long-term product objective is to reduce unnecessary external handoffs across learning, teaching, research, productivity, and educational content creation through real value, not lock-in. During recurring research and improvement cycles, record observed or user-reported workflow gaps in the existing [initiative roadmap](mini-saas-product-initiative.md) or the relevant existing tool metadata/spec. For each gap capture the task and affected users, external tools used, current Lycium alternative and limits, candidate response (improve an existing tool, add a tool, connect existing capabilities, or integrate an external service), required shared capabilities, strategic priority, competitive quality target, evidence/confidence, and next validation.

Prefer improving or composing existing Lycium capabilities. Add a new product only when the workflow has distinct independent value and no existing product can serve it without distortion. External integrations must preserve user choice, portability, privacy, and cost approval boundaries. Treat coverage as a prioritized portfolio goal, not a mandate to implement every conceivable task; do not equate more routes with better coverage.

## Adding a utility

1. Implement the reusable interaction as a small React component in `apps/lycium-web/src/components/Utilities/`. Keep its deterministic domain logic in a UI-independent module and add focused unit tests.
2. Register it once in `utilityRegistry.tsx`: stable ID, title, concise description, subject, standalone route, optional `tileSize` (`"compact"` 1×1 default for utilities, `"standard"` 2×1 for advanced utilities, `"expanded"` 2×2 for Studios), icon, component, and any relevant studio recommendations. `tileSize` communicates functional scope, not quality, and stays independent of `classification` and quality profiles.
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
