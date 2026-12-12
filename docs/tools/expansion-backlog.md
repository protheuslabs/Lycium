# Lycium Application Ecosystem — Expansion Backlog

## Implemented in Recent Passes
- **Studios:** Planner Studio (`/tools/planner`), Flashcards (redesign + Match), Pomodoro (redesign + Web Audio), Study Radio (redesign).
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
- **Creative & Media:** Video Editor, Audio Editor, Screenshot Studio, Subtitle Editor, Storyboard Studio, Thumbnail Designer, Animation Studio, Infographic Builder
- **Knowledge & Thinking:** Knowledge Graph, Argument Mapper, Research Studio, Annotation Studio, Idea Incubator, Personal Wiki, Second Brain, Concept Mapper, Memory Palace Builder, Scenario Planner
- **Business & Dev:** CRM Studio, Financial Modeling Studio, Market Research Workspace, Pricing Simulator, Proposal Builder, Process Mapper, KPI Dashboard Builder, SOP Builder, API Studio, Database Designer, Code Playground, Architecture Designer, Algorithm Visualizer, Network Designer, Terminal Trainer, Automation Studio
- **Creation & Composable:** Website Builder (Visual editing combined with Code Sandbox), Form Builder, Diagram Studio, UI Designer (Lightweight Figma alternative), Vector Studio (SVG editing, layers, paths, transformations), Font Studio, Document Studio, Interactive Chart Builder, Floor Plan Designer, CAD Studio, Spreadsheet Studio (Formulas, cell editing, charts, multiple sheets), Database Studio (Local SQL databases using WebAssembly), Audio Studio (Waveform editing, effects, multitrack composition), 3D Studio (Scene editing, geometry, materials, lighting using Three.js), Notebook Studio (Jupyter + Observable: executable code, text, interactive visualizations), Workspace Builder, Tool Workflow Builder, Simulation Studio, Objective Studio, Context Studio

### 3D Studio — Creative Modeling Follow-up
- Harden topology operations with edge movement, boundary-aware face deletion, consistent normals, and undoable multi-step modeling transactions.
- Add bevel and inset only after deterministic topology tests cover concave faces, shared edges, boundaries, and degenerate geometry.
- Evaluate a maintained mesh-boolean library (Manifold is a candidate) for union/subtraction; benchmark its WASM size, browser memory, license, and static deployment before adoption. Do not fake booleans by grouping overlapping meshes.
- Add non-destructive modifiers, UV editing, image textures, richer material assignment, shadows, environment lighting, and render/export presets as actual course-authoring use cases require them.
- Add a timeline, keyframes, and simple animation playback in a later pass; preserve the existing distinction between authoring preview and passive lecture playback.
- Add rigging, inverse kinematics, sculpting, procedural geometry, physics, and particle systems only as separately scoped capabilities with real consumers.

### CAD Studio — Separate Exact-Geometry Product
- Establish a distinct CAD document with exact B-rep solids, dimensioned sketches and geometric constraints, parametric feature history, and deterministic regeneration. Do not promote `lycium-3d-scene` polygon meshes to authoritative CAD solids.
- Evaluate OpenCascade.js/Replicad/brepjs and native/on-server alternatives for STEP interoperability, static-host size, license obligations, browser memory, and editing reliability before selection.
- After sketches, extrusion/revolution, and feature regeneration are reliable, add fillets/chamfers, assemblies and constraints, measurements, technical drawings, and STEP import/export.
