# Lycium Application Ecosystem — Expansion Backlog

## Implemented in Recent Passes
- **Studios:** Planner Studio (`/tools/planner`), Flashcards (redesign + Match), Pomodoro (redesign + Web Audio), Study Radio (redesign), Audio Studio (non-destructive multitrack editing, browser-local playback/persistence, microphone capture path, and rendered WAV export).
- **3D Studio foundation:** Real Three.js viewport, hierarchical scene documents, object/material/light/camera editing, basic mesh Edit Mode, local scene library, agent command API, and GLTF/GLB/OBJ/STL/native interchange. Advanced modeling remains in the roadmap below.
- **Utilities:** Password Generator, Decision Matrix, Priority Matrix, Time Tracker, Checklist Builder, Teleprompter, JSON Studio, Business Model Canvas, Screen Recorder, Markdown Editor, Signature Maker, Job Application Tracker, Reading Tracker, Routine Builder, Meal & Grocery Planner, Invoice Studio, Text Diff Checker, Aspect Ratio & CSS Shadow Studio, File Checksum Calculator, UUID/Base64/Timestamp Suite, Image Compressor/Resizer/Converter, Cron Expression Builder, CSV ↔ JSON Converter, Text Case/Sort/Deduplicator, Dice & Probability Simulator.

## Remaining Backlog

### Organization & Personal Life
- Workload Planner, Meeting Planner, Schedule Poll, Goal Roadmap, Distraction Log, Clipboard Workspace
- Packing List, Chore Planner, Personal Inventory, Weekly Budget Planner, Sleep Planner, Screen Time Journal, Travel Planner, Event Planner, Home Maintenance Tracker, Wardrobe Planner, Family Organizer, Relationship Manager, Digital Decluttering Workspace, Gift Planner, Recipe Studio, Life Dashboard

### File & Developer Utilities
- PDF Compressor, PDF Page Extractor, PDF to Image, Image to PDF, OCR Scanner, File Converter
- Barcode Generator, QR Code Scanner, SVG Optimizer, Favicon Generator, Image Metadata Viewer/Remover, Duplicate File Finder, Batch File Renamer, Markdown Table Generator, JSON Schema Validator, Responsive Design Previewer

### Studios & Composable Applications
- **Creative & Media:** Video Editor, Screenshot Studio, Subtitle Editor, Storyboard Studio, Thumbnail Designer, Animation Studio, Infographic Builder
- **Knowledge & Thinking:** Knowledge Graph, Argument Mapper, Research Studio, Annotation Studio, Idea Incubator, Personal Wiki, Second Brain, Concept Mapper, Memory Palace Builder, Scenario Planner
- **Business & Dev:** CRM Studio, Financial Modeling Studio, Market Research Workspace, Pricing Simulator, Proposal Builder, Process Mapper, KPI Dashboard Builder, SOP Builder, API Studio, Database Designer, Code Playground, Architecture Designer, Algorithm Visualizer, Network Designer, Terminal Trainer, Automation Studio
- **Creation & Composable:** Website Builder (Visual editing combined with Code Sandbox), Form Builder, Diagram Studio, UI Designer (Lightweight Figma alternative), Vector Studio (SVG editing, layers, paths, transformations), Font Studio, Document Studio, Interactive Chart Builder, Floor Plan Designer, CAD Studio, Spreadsheet Studio (Formulas, cell editing, charts, multiple sheets), Database Studio (Local SQL databases using WebAssembly), 3D Studio (Scene editing, geometry, materials, lighting using Three.js), Notebook Studio (Jupyter + Observable: executable code, text, interactive visualizations), Workspace Builder, Tool Workflow Builder, Simulation Studio, Objective Studio, Context Studio

### 3D Studio — Creative Modeling Follow-up
- **Start here:** complete the ordered shared-framework and Studio backlog in [3D framework architecture](../architecture/3d-framework.md). The shared viewport, generic transforms, and independent consumer are now real code; do not reimplement them.
- **Selection/interaction:** add component/object box selection, direct vertex/edge/face transform gizmos, hover/selection states, selection filters, connected-selection operations, and cycling. Keep stable document IDs authoritative. Test nested parent transforms and pointer/touch behavior.
- **Hierarchy:** implement keyboard-accessible drag reparenting with cycle rejection, world-transform preservation, explicit drop targets, and clear failure feedback. Add tree search/type filters, lock state, ungroup, and context actions only with matching commands/tests.
- **Mesh reliability:** harden vertex/edge/face operations for boundaries and disconnected components; add edge movement, weld/merge-by-distance, recalculate normals, fill holes, and safe component deletion. Every operation must validate geometry and commit as one undoable command; add deterministic tests before exposing its UI.
- **Topology library evaluation:** before custom inset/bevel/boolean work, compare maintained polygon/solid libraries and browser implementations. Measure package/WASM size, static-export delivery, license, memory, invalid-input recovery, topology quality, and independent fixture results. Implement only capabilities that pass those gates; grouping must never be presented as boolean union.
- **Materials and output:** when course-authoring needs demonstrate the gap, add shared/duplicated materials, UV/image texture editing, environment lighting, shadow controls, render presets, and export options. Keep engineering physical-material data separate from visual shading.
- **Agent operations:** publish machine-readable schemas and limits for existing validated commands; add inspect/measure and richer operation discovery as the domain model supports them. Demonstrate the same scene authored via UI and agent commands, then rendered/exported. Do not add arbitrary code execution or privileged remote persistence.
- **Performance/reliability:** verify context-loss recovery, disposal, representative scene latency/frame rate/memory, large imports, and mobile/touch interaction across supported browsers. Preserve lazy loading and static GitHub Pages compatibility.
- **Later, separate product concerns:** keep exact B-rep/constrained-feature CAD in [CAD Studio](#cad-studio--separate-exact-geometry-product). Animation can share viewport interactions but needs its own versioned timeline/keyframe semantics and artifacts compatible with passive Lecture Player; do not turn the learner player into an authoring runtime. Rigging, inverse kinematics, sculpting, physics, and particles need separate consumers and acceptance criteria.

### CAD Studio — Separate Exact-Geometry Product
- Establish a distinct CAD document with exact B-rep solids, dimensioned sketches and geometric constraints, parametric feature history, and deterministic regeneration. Do not promote `lycium-3d-scene` polygon meshes to authoritative CAD solids.
- Evaluate OpenCascade.js/Replicad/brepjs and native/on-server alternatives for STEP interoperability, static-host size, license obligations, browser memory, and editing reliability before selection.
- After sketches, extrusion/revolution, and feature regeneration are reliable, add fillets/chamfers, assemblies and constraints, measurements, technical drawings, and STEP import/export.
