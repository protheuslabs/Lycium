---
tool: diagram-studio
name: "Diagram Studio"
classification: utility
subject: "General"
route: /utilities/diagram-studio
priority: high
review_status: reviewed
maturity: unassessed
last_substantive_review: 2027-01-01
reference_minimum: 5
---

# Diagram Studio

## User journey

Create a process or flow diagram, arrange and connect shapes, label relationships, save multiple named documents locally, and exchange a versioned Lycium JSON document. This is a structured node-and-edge editor, not a general illustration canvas or BPMN/UML validator.

## Capability audit — 2026-12-14

| Capability | State | Evidence / next action |
| --- | --- | --- |
| Add start/end, process, decision, and document shapes | implemented | `DiagramStudioUtility.tsx`; node kind is preserved in `diagramStudioModel.ts`. |
| Connect, label, edit, and delete relationships | implemented | React Flow handles and selection inspector; model rejects self, duplicate, and dangling connections. |
| Arrange nodes and edit node descriptions | implemented | Drag positions persist; deterministic layered auto-arrangement is available. It is not an optimizer and cyclic graphs may require manual adjustment. |
| Named projects, local autosave, and reopen | implemented | Versioned document stored in IndexedDB by `diagramStudioStorage.ts`. |
| Import/export and validation | implemented | Versioned portable JSON; parser validates limits, kinds, unique IDs, endpoints and finite coordinates. SVG/PNG export and external diagram formats remain open. |
| Keyboard and mobile editing | partial | React Flow provides canvas navigation/controls and mobile toolbar/inspector layout. Screen-reader traversal of graph topology and touch connection gestures need deeper assistive-technology review. |

## Design reference review — 2026-12-14

- **Primary implementation reference: React Flow** ([examples](https://reactflow.dev/examples), [package](https://www.npmjs.com/package/@xyflow/react)). The installed `@xyflow/react@13.0.3` is used by concept maps and database diagrams and is already in the dependency graph. Its node/edge model, connection handles, minimap, zoom/pan, and static-export-compatible client rendering directly fit this structured graph use case; no new graph library was justified.
- **Product reference: Excalidraw** ([repository](https://github.com/excalidraw/excalidraw), [live app](https://excalidraw.com/)). The public project describes a hand-drawn whiteboard and MIT license. It is a broad freeform canvas, while this tool requires typed process nodes and validated relationships; adding its editor would duplicate a separate visual workflow. Its export/open-format behavior is a future interoperability reference. No authenticated or collaboration flow was tested.
- **Product reference: diagrams.net** ([app](https://app.diagrams.net/), [source repository](https://github.com/jgraph/drawio)). Broad diagram types and mature file interoperability are useful benchmarks. Its source/reuse licensing was not independently cleared in this pass, and embedding its full application would exceed the bounded structured editor objective.
- Actual post-change browser review: Chromium desktop and Pixel 7 viewport; project editing, local persistence/reopen, portable JSON download, architecture route, and horizontal-overflow checks. Automated visual screenshots are recorded by the focused Playwright workflow.

## Open-source implementation decision

Reuse existing React Flow rather than implement pointer geometry, pan/zoom, node connection, or minimap behavior. The document contract and deterministic validation are custom because process-shape semantics and portability are Lycium-owned; they do not duplicate the graph interaction engine.

## Remaining limitations

- No BPMN/UML/C4 conformance, automatic routing, SVG/PNG renderer, collaboration, or cloud synchronization.
- Auto-arrangement is intentionally small and deterministic; complex cyclic/large layouts need manual review.
- Evaluate screen-reader graph navigation and additional file-format import only when user evidence warrants it.

## External references

- [FigJam](https://help.figma.com/hc/en-us/articles/1500004414542-Create-diagrams-and-flows-with-connectors-in-FigJam) (workflow; first-party page reviewed 2026-12-27, not executed). Attach and label connectors directly; compare keyboard and touch-friendly edge construction.
- [Lucidchart](https://help.lucid.co/hc/en-us/articles/15927090927508-Create-a-process-diagram-from-CSV-import) (workflow; first-party page reviewed 2026-12-27, not executed). Build process diagrams from CSV; investigate deterministic table-to-diagram import while preserving typed graph constraints.

- [React Flow examples](https://reactflow.dev/examples) — implementation and interaction documentation; package is already installed under MIT.
- [Excalidraw source](https://github.com/excalidraw/excalidraw) — MIT product and open-format benchmark; not adopted.
- [diagrams.net source](https://github.com/jgraph/drawio) — product comparison; no source copied and license suitability was not established here.

- [Microsoft Visio cross-functional flowchart](https://support.microsoft.com/en-us/visio/create-a-cross-functional-flowchart-in-visio-for-the-web) — **competitive/workflow**; process owners assign steps to functional swimlanes and phases. Benchmark lane ownership labels and clear boundaries; not a requirement for BPMN.
- [yEd Live](https://www.yworks.com/products/yed-live.html) — **competitive/visual**; browser graph editing includes automatic layout, annotated nodes and SVG/PNG/PDF output. Benchmark stable layout, fit-to-diagram and useful artifact export; no proprietary yFiles reuse.
- [Mermaid flowcharts](https://mermaid.js.org/syntax/flowchart) — **workflow/technical**; documentation authors can describe shapes, labeled links and subgraphs textually. Benchmark portable text output with safely escaped labels and deterministic IDs.
- [Eraser freeform diagrams](https://docs.eraser.io/freeform-diagrams) — **interaction/workflow**; teams combine groups, text and connectors with explicitly managed positions; compare sensible defaults, editable grouping and easy selection/connector labeling. Avoid importing an unrelated AI service.


New references reviewed on 2026-12-28 from first-party documentation and public product materials only. No authenticated comparative operation, performance measurement, or production verification was performed; these are proposed acceptance targets, not verified capabilities. Existing evidence and ratings are unchanged.

## Competitive workflow gaps and next development targets — 2026-12-28

Current source shows `DiagramWorkspace` in `DiagramStudioUtility.tsx` and the typed flat document and validation in `diagramStudioModel.ts`. The December 27 target-selector and breadth-first feedback-loop changes are present in the shared workspace; import/export remains versioned JSON with no SVG/PNG export, project snapshots are browser-local. No new comparative browser test was run.

1. **P1 artifact export (yEd Live / Mermaid):** create a decision diamond with Yes/No branches and a loop, export SVG, confirm the downloaded standalone document has every label, shape and link, fits without clipped content, safely escapes user text, and does not change the saved JSON project.
2. **P2 editing recovery and accessibility (FigJam / Eraser):** build and label a five-node workflow using keyboard-accessible connection targets; delete a node with two edges, undo and redo as a single transaction including all dependencies; confirm selection/focus stays actionable on desktop and narrow touch viewport. Capture screenshots and tab sequence.
3. **P3 process ownership (Visio / Mermaid):** create two labeled lanes or subgraphs, move steps between them without losing IDs or cross-boundary arrows, export/reopen and check exact lane ownership. Keep process ownership distinct from formal BPMN execution.

## Open-Source Implementations — 2026-12-28

- **Existing direct dependency, not a new adoption:** [xyflow/xyflow at 9635a064](https://github.com/xyflow/xyflow/tree/9635a064f9d44cc10c460e3a0c9ca20ad0852450), release `@xyflow/react@13.0.3`; the annotated tag resolves to that commit. The upstream [LICENSE](https://github.com/xyflow/xyflow/blob/9635a064f9d44cc10c460e3a0c9ca20ad0852450/LICENSE) and package manifests identify MIT, including commercial use subject to preserving the copyright and permission notice. Source locations verified in the pinned tree: `packages/react/src/components/Handle/index.tsx`, `NodeWrapper/index.tsx`, `EdgeWrapper/index.tsx`; candidate upstream regression coverage in `packages/system/src/utils/graph.test.ts`, `tests/playwright/e2e/click-connect.spec.ts`, `reconnect-edge.spec.ts`, and `viewport.spec.ts` (located, not run). Prefer supported APIs over copying internal modules.
- Dependency review: the pinned React package declares xyflow system, classcat, react-compiler-runtime and Zustand, with React/React DOM peers. Its system package declares D3 drag/interpolate/selection/zoom and corresponding types. Both xyflow packages declare MIT; full independent transitive-license/security review is not established here, so no new vendoring, version upgrade or fork is authorized by this reference review. Existing client-side Graph Workspace is registered in [shared primitives](../../shared-primitives.md); keep graph rendering, validated document operations and storage separate. Monitor upstream releases/security notices before upgrades, and exercise local model and browser tests on the exact upgraded lockfile.



## 2026-12-27 focused workflow improvements

Bounded feedback-loop arrangement and drag-free node linking. Previous arrangement assigned increasing layers to feedback cycles and spread unrelated roots across columns. Breadth-first layers put roots together, remain finite for loops; connection inspector now offers available targets and calls the existing validated edge operation. React Flow remains the established dependency; no new source or dependency. Architecture Designer shares this workspace and may inherit the fixes; not separately counted.

Quality dimensions: Functionality, accessibility, responsiveness. Complex directed graphs remain manually editable; no optimizer or screen-reader audit. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.

### Dec 29, 2026 — scoped workflow correction

Connection workflow: choosing another source clears the prior destination instead of allowing an accidental connection with stale inspector state. Existing React Flow integration and connection-workflow references retained; no new dependency. Browser test selects a target then adds a different source and verifies no target is selected. Shared architecture surface inherits the correction; counted once. No assessment score or maturity promotion.

## 2027-01-01 focused workflow improvements

A mistaken component or connection deletion previously had no recovery, and deleting a component discarded all attached relationships. Added immediate transaction-level Undo deletion (restores complete document, including labels and edges; resets on the next edit or project switch). Added deterministic, limited Mermaid flowchart download for documentation: generated IDs isolate imported IDs, decision/start/end shapes and links are preserved, and delimiter/markup characters are encoded. JSON remains the lossless project format; Mermaid does not preserve positions or descriptions. Existing FigJam/Eraser recovery and Mermaid documentation references guide this bounded improvement. No source copied or dependency added. Model tests and grouped `e2e/jan1-studios.spec.ts` cover regression targets; integrated browser/live verification pending. No score or maturity promotion.
