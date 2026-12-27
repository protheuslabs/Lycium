---
tool: diagram-studio
name: "Diagram Studio"
classification: utility
subject: "General"
route: /utilities/diagram-studio
priority: high
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-27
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

## 2026-12-27 focused workflow improvements

Bounded feedback-loop arrangement and drag-free node linking. Previous arrangement assigned increasing layers to feedback cycles and spread unrelated roots across columns. Breadth-first layers put roots together, remain finite for loops; connection inspector now offers available targets and calls the existing validated edge operation. React Flow remains the established dependency; no new source or dependency. Architecture Designer shares this workspace and may inherit the fixes; not separately counted.

Quality dimensions: Functionality, accessibility, responsiveness. Complex directed graphs remain manually editable; no optimizer or screen-reader audit. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.
