---
tool: architecture-designer
name: "Architecture Designer"
classification: utility
subject: "Engineering"
route: /utilities/architecture-designer
priority: high
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-14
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
