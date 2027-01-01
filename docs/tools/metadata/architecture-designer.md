---
tool: architecture-designer
name: "Architecture Designer"
classification: utility
subject: "Engineering"
route: /utilities/architecture-designer
priority: high
review_status: reviewed
maturity: unassessed
last_substantive_review: 2027-01-01
reference_minimum: 5
---

# Architecture Designer

## User journey

Represent application architecture with named components and directed connections, annotate responsibilities, arrange a view, preserve multiple local projects, and export/import a portable Lycium document. It is a general architecture sketching tool, not an executable deployment planner or formal C4/UML/Archimate modeler.

## Capability audit — 2026-12-14

| Capability | State | Evidence / next action |
| --- | --- | --- |
| Add client, web app, API, service, database, cache, queue, storage, and external-system components | implemented | Architecture-specific node kinds in `diagramStudioModel.ts` and `DiagramStudioUtility.tsx`. |
| Annotate components and relationships | implemented | Inspector edits name, type, description, and selected connection label. |
| Connect components, edit layout, and remove selections | implemented | Existing React Flow interaction host with validated model operations. |
| Named project persistence and portable import/export | implemented | IndexedDB storage; versioned JSON parse rejects a different document kind and invalid/dangling links. |
| Automatic organization | partial | Simple deterministic layered arrangement; not a topology-aware graph optimizer, deployment validator, or cloud topology compiler. |
| Architecture notation and collaboration | intentionally excluded | C4, UML, deployment-provider semantics, team sync, and infrastructure-as-code generation are excluded until there is a concrete workflow and validation target. |
| Mobile and accessible workflows | partial | Responsive stacked inspector, horizontally scrollable component actions, and browser viewport checks; full screen-reader graph semantics need review. |

## Design reference review — 2026-12-14

- **Implementation reference: React Flow** ([examples](https://reactflow.dev/examples), [package](https://www.npmjs.com/package/@xyflow/react)). Already installed at `@xyflow/react@13.0.3`, MIT; reuses connection/selection/viewport behavior shared with concept maps and database diagrams.
- **Product reference: diagrams.net** ([app](https://app.diagrams.net/), [repository](https://github.com/jgraph/drawio)). Used as a benchmark for arranging architecture components and portable diagrams, not as a license-cleared code dependency; no upstream code was copied.
- **Product reference: Excalidraw** ([app](https://excalidraw.com/), [source](https://github.com/excalidraw/excalidraw)). MIT project is oriented around freehand whiteboard drawings; its sketchability is not the primary workflow for typed architecture component maps.
- Automated Chromium checks cover route, typed node editing, deterministic arrangement, IndexedDB save, and desktop/mobile document overflow. This does not establish formal notation conformance.

## Open-source implementation decision

The two existing utilities had duplicated mouse-only SVG canvases. They now share an editor host and storage adapter but keep `kind`-specific validated documents and component vocabularies. This is a direct reuse of a currently installed capability with two real consumers, not a new graph abstraction for hypothetical future applications.

## Remaining limitations

- No formal C4/UML support, cloud-provider icons, deployment validation, IaC generation, collaboration, or cross-device persistence.
- Auto-arrange uses simple graph layers and may be poor for cycles or highly connected layouts.
- Screen-reader graph navigation and touch-to-connect need dedicated accessibility review.

## External references

- [Lucidchart](https://help.lucid.co/hc/en-us/articles/16262874090900-Create-a-sequence-diagram-with-UML-markup-in-Lucidchart) (workflow; first-party page reviewed 2026-12-27, not executed). Generate a sequence diagram from UML markup; investigate deterministic import/export for architecture documentation, not a promise of UML parity.
- [FigJam](https://help.figma.com/hc/en-us/articles/1500004414542-Create-diagrams-and-flows-with-connectors-in-FigJam) (visual/workflow; first-party page reviewed 2026-12-27, not executed). Connect shapes with arrows and editable labels; benchmark attaching endpoints and readable directed edges in architecture diagrams.

- [React Flow examples](https://reactflow.dev/examples) — existing interactive canvas implementation documentation.
- [diagrams.net application](https://app.diagrams.net/) — broad diagram and file interoperability benchmark; code/license not adopted.
- [Excalidraw repository](https://github.com/excalidraw/excalidraw) — MIT freeform reference; no dependency added.

- [Structurizr DSL](https://docs.structurizr.com/dsl/tutorial) — **competitive/workflow**; software architects maintain a model and derive multiple views from it. The documented model/view separation suggests stable component IDs and filtered views; formal C4 conformance is outside current scope.
- [Eraser architecture diagrams](https://docs.eraser.io/cloud-architecture-diagrams) — **competitive/visual**; engineering teams define architecture diagrams using concise text, grouped regions and directional connections. Benchmark grouping and readable default layout with a queue/worker example; no AI or cloud integration is required.
- [Mermaid flowchart syntax](https://mermaid.js.org/syntax/flowchart) — **workflow/technical**; developers embed text-defined relationships and subgraphs in documentation. Benchmark limited, safely escaped export from the canonical graph, not unrestricted executable markup.
- [yEd Live](https://www.yworks.com/products/yed-live.html) — **competitive/interaction**; browser-based diagrams offer automatic layout, annotations and vector/raster export. Benchmark one-click fit, readable routing and exporting the whole graph, without importing proprietary yFiles.


New references reviewed on 2026-12-28 from first-party documentation and public product materials only. No authenticated comparative operation, performance measurement, or production verification was performed; these are proposed acceptance targets, not verified capabilities. Existing evidence and ratings are unchanged.

## Competitive workflow gaps and next development targets — 2026-12-28

Code review at this pass: `DiagramWorkspace` in `DiagramStudioUtility.tsx` uses architecture-specific node types and an inspector, with explicit target selection as a drag alternative; `diagramStudioModel.ts` holds a flat typed node/link document and `diagramStudioStorage.ts` is browser-local. Export is JSON only. The feedback-loop layout improvements in Diagram Studio share the editor. No new comparative browser test was run.

1. **P1 portable shareable output (yEd Live / Mermaid):** export a five-component client → API → service → queue/worker diagram with labeled edges to an SVG or intentionally limited Mermaid subset. Validate a standalone render, readable full graph and labels, and a safe escape fixture for quotes, markup and Unicode; preserve versioned JSON as the lossless format.
2. **P2 topology readability (Eraser / yEd Live):** use a cyclic service/queue graph and disconnected external dependency; test two arrangement runs for deterministic positions, no overlap on the representative fixture, all nodes and arrows visible after fit, and unchanged labels and IDs. Preserve manual positions unless arrangement is explicitly selected.
3. **P3 architecture scope boundaries (Structurizr):** model two named regions with cross-region relationships and retain stable IDs across an overview and focused view. Test reload, revision of a component name, and preservation of connections on both views. Do not advertise C4 or provider validation without explicit conformity tests.

## Open-Source Implementations — 2026-12-28

- **Existing direct dependency, not a new adoption:** [xyflow/xyflow at 9635a064](https://github.com/xyflow/xyflow/tree/9635a064f9d44cc10c460e3a0c9ca20ad0852450), release `@xyflow/react@13.0.3`; the annotated tag resolves to that commit. The upstream [LICENSE](https://github.com/xyflow/xyflow/blob/9635a064f9d44cc10c460e3a0c9ca20ad0852450/LICENSE) and package manifests identify MIT, including commercial use subject to preserving the copyright and permission notice. Source locations verified in the pinned tree: `packages/react/src/components/Handle/index.tsx`, `NodeWrapper/index.tsx`, `EdgeWrapper/index.tsx`; candidate upstream regression coverage in `packages/system/src/utils/graph.test.ts`, `tests/playwright/e2e/click-connect.spec.ts`, `reconnect-edge.spec.ts`, and `viewport.spec.ts` (located, not run). Prefer supported APIs over copying internal modules.
- Dependency review: the pinned React package declares xyflow system, classcat, react-compiler-runtime and Zustand, with React/React DOM peers. Its system package declares D3 drag/interpolate/selection/zoom and corresponding types. Both xyflow packages declare MIT; full independent transitive-license/security review is not established here, so no new vendoring, version upgrade or fork is authorized by this reference review. Existing client-side Graph Workspace is registered in [shared primitives](../../shared-primitives.md); keep graph rendering, validated document operations and storage separate. Monitor upstream releases/security notices before upgrades, and exercise local model and browser tests on the exact upgraded lockfile.

### Dec 29, 2026 — scoped workflow correction

Shared diagram inspector now clears an obsolete connection destination on source changes; see Diagram Studio Dec 29 for test and reference rationale. No additional improvement count or maturity change. No assessment score or maturity promotion.

## 2027-01-01 focused workflow improvements

Shared Diagram Studio workspace adds immediate deletion recovery and escaped Mermaid documentation export; see Diagram Studio January 1 entry for counts and rationale. Architecture components export as labeled boxes; this is not formal C4/UML or a lossless layout exchange. Existing Mermaid and yEd documentation informed the format choice. No dependency added; grouped architecture route test covers exact bytes and unchanged editable JSON. Integrated browser/live verification pending; no separate improvement count or maturity promotion.
