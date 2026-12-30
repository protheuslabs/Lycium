# Lycium Shared Primitive Catalog

Updated: 2026-12-30

**Before implementing any new tool capability, check this catalog and [the Mini-SaaS shared capability registry](mini-saas-product-initiative.md#shared-capability-registry) so tools compose existing browser-native primitives rather than duplicating audio, PDF, ASR, data, or handoff stacks.**

Follow the [open-source-first policy](open-source-first-development.md) when adopting or developing shared infrastructure. Register each adoption or justified extraction here so later agents can discover and verify it.

Substantial shared primitives must remain:
- **UI-independent** (no React imports; reusable by multiple utilities, Studios, and agents).
- **Independently tested** (deterministic unit tests under `apps/lycium-web/src/`).
- **Lazy-loaded** when heavy (WebAssembly, ONNX weights, large encoders).
- **Local-first** with no mandatory paid APIs and compatible with Next.js static export (`NEXT_OUTPUT=export`, `/Lycium` basePath).

---

## Implemented Shared Primitives

### `SVC-01` — Neural Speech Synthesis Runtime
- **Location:** `apps/lycium-web/src/runtime/speechService.ts`, `lectureNarration.worker.ts`, `browserKokoroAudioCache.ts`
- **API:** `SPEECH_MODELS`, `listSpeechVoices`, `checkSpeechCompatibility`, `loadSpeechModel`, `generateSpeech`, `unloadSpeechModel`, `getSpeechDiagnostics`
- **Consumers:** `Speech Studio` (`/tools/speech`), `Speech Reader` (`/utilities/speech-reader`), `Flashcards` pronunciation, `Lecture Player`
- **Dependencies:** `kokoro-js@1.2.1` (Apache-2.0), bundled `@huggingface/transformers` + `onnxruntime-web` (pinned in `apps/lycium-web/next.config.mjs`)
- **Runtime:** Browser Web Worker; WebGPU preferred with explicit WASM fallback; lazy model load & unload; cached audio/model reuse
- **Tests:** `apps/lycium-web/src/runtime/speechService.test.ts`, `browserKokoroNarration.test.ts`
- **Known limits:** Requires browser WebGPU or WASM; long-form throughput & memory depend on client GPU/RAM.
- **CPU-First Lightweight Provider Evaluation (`2026-12-09`):**
  - **Goal:** Extend `speechService.ts` (preserving `kokoro-js` as a high-quality provider and `window.speechSynthesis` as emergency fallback) with a CPU-first WASM/ONNX default candidate that runs fast without WebGPU, supports lazy init, persistent Cache/IndexedDB storage, progressive sentence-level playback + highlighting, rate control, cancellation, and voice selection.
  - **Candidates investigated:**
    1. **Klein TTS X1.5 Flash (`1.7M`) & Flash-Lite (`0.4M`)** (`klein-ml`, **Apache-2.0**): Ultra-compact parameter counts (`0.4M` / `1.7M`), ships `onnx/encoder.onnx` + `onnx/decoder.onnx` alongside `@kleinml/kleintts` (CPU/ONNX). Strongest download-size & low-end CPU/WASM candidate; requires verifying browser `onnxruntime-web` compatibility, phoneme/G2P dependencies, and subjective voice quality on STEM text.
    2. **Kyutai Pocket TTS** (`kyutai-labs/pocket-tts`, **MIT** code / **CC BY 4.0** weights, ~100M params total): Existing browser-compatible WASM/ONNX ports (`KevinAHM/pocket-tts-onnx`, `KevinAHM/pocket-tts-web`) split FlowLM + Mimi codec with INT8 quantization, SentencePiece tokenization, and `AudioWorklet` streaming. Higher voice naturalness and voice conditioning, but larger download/RAM footprint and Hugging Face gated acceptable-use terms on weights.
  - **Promotion gate (do not promote to default until verified):** Benchmark download size, cold init, warm RTF/latency, peak memory, math/chemistry/abbreviation pronunciation, and long-form stability across **Chrome, Safari, and Firefox** (including lower-powered devices), then wire into textbook/Library reader, `Flashcards`, and `SpeechReadingAids` through `speechService.ts`.

### `SVC-01B` — Audio Container Assembly & Export Encoding
- **Location:** `apps/lycium-web/src/components/Utilities/textToSpeechAudio.ts`
- **API:** `inspectWaveBlob`, `assembleWav`, `assembleMp3`, `buildId3v2Tag`, `MP3_QUALITY_OPTIONS`
- **Consumers:** `Speech Studio`, `Speech Reader`
- **Dependencies:** Zero runtime deps for WAV (`Blob`/PCM slices); lazy `import("@breezystack/lamejs")` (`1.2.7`, LGPL-3.0) only for MP3 export
- **Runtime:** Pure Web APIs (`Blob`, `DataView`, `ArrayBuffer`); works in Node/Vitest and browser main thread/workers
- **Tests:** `apps/lycium-web/src/components/Utilities/textToSpeechAudio.test.ts`
- **Known limits:** Expects matching sample rate/channel format across joined segments; no sample-rate resampling inside `assembleWav` yet (see `SVC-03`).

### `SVC-01D` — Local Audio Editing, Playback, Waveform & WAV Rendering
- **Location:** `apps/lycium-web/src/runtime/audioWaveform.ts`, `audioStudioModel.ts`, `audioStudioAudioEngine.ts`, `audioStudioRender.ts`, `audioStudioStorage.ts`
- **API:** UI-independent waveform-envelope computation; versioned serializable project and deterministic editing commands (`audioStudioAgentApi.inspect/execute`); browser decode/import, synchronized `AudioContext` playback, seek/pause, mute/solo/gain/pan/filter, stereo peak metering; bounded PCM WAV render; IndexedDB project/archive persistence.
- **Consumers:** Audio Studio (`/utilities/audio-editor`); waveform envelope shared with Speech Studio's `SpeechWaveform.tsx`. Future consumers must preserve their own document types and compose these runtime operations directly.
- **Dependencies:** Existing browser Web Audio/MediaRecorder APIs and existing `fflate@0.8.3` for portable archives; no new package. WAV encoding is deterministic TypeScript PCM16; imported compressed formats are limited to codecs supported by the current browser's `decodeAudioData`.
- **Runtime:** Browser-local, no server or paid service; core model, envelope, audio render, and storage modules have no React imports. Playback schedules against `AudioContext.currentTime`; source assets remain immutable while clips refer to offsets.
- **Tests:** `audioWaveform.test.ts`, `audioStudioModel.test.ts`, `audioStudioRender.test.ts`, `audioStudioStorage.test.ts`, and browser acceptance `e2e/audio-studio.spec.ts`.
- **Known limits:** The current project cap is 128 MiB per imported file / 512 MiB decoded audio per workspace. Export is PCM16 WAV only. No spectrum/spectrogram, pitch-preserving stretch, noise reduction, broad codec export, advanced routing, or full generic timeline API. Browser codec, IndexedDB quota, microphone permission, and device behavior vary.

### `SVC-06A` — PDF Rendering & Text Extraction (Read-Only)
- **Location:** `apps/lycium-web/src/components/Library/LibraryPdfViewer.tsx`, `apps/lycium-web/src/components/Slideshow/presentationImport.ts`
- **API:** Dynamic `import("pdfjs-dist")` configured worker, virtualized page canvas/text rendering, native document-outline destination resolution, and local page-text search over the opened PDF. Search uses a bounded per-document page-text cache and never persists extracted text.
- **Consumers:** `Library Reader`, `Slideshow` PDF slide import
- **Dependencies:** `pdfjs-dist@6.2.108` (Apache-2.0)
- **Runtime:** Browser + Web Worker; read-only parsing and canvas rasterization
- **Tests:** `apps/lycium-web/src/components/Library/libraryPdfSearch.test.ts`, `apps/lycium-web/src/components/Library/libraryPdfOutline.test.ts`, `apps/lycium-web/e2e/library-workspace.spec.ts`
- **Known limits:** Does not modify, merge, split, or save PDFs. Preserve original Library PDFs as immutable reference artifacts.

### `SVC-06C` — Reused PDF Page Thumbnails
- **Location:** `apps/lycium-web/src/components/Library/libraryPdfThumbnails.ts`
- **API:** Register/unregister the Reader's already-loaded PDF.js document by source URL; lazily render requested page thumbnails and reuse bounded cached results.
- **Consumers:** Library Reader page-thumbnail navigation
- **Dependencies:** Existing `pdfjs-dist` document from `LibraryPdfViewer`; no second document fetch or additional PDF runtime.
- **Tests:** Verify through the Library Reader browser acceptance flow, including page navigation and document cleanup.
- **Known limits:** Thumbnails are an in-session navigation aid, not durable cover assets. Cover acquisition remains a separate, rights-sensitive catalog workflow. Federated sources without an active PDF.js document do not expose this local thumbnail view.

### `SVC-06B` — Client-Side PDF Mutation Primitive (`pdf-lib`)
- **Location:** `apps/lycium-web/src/runtime/pdfMutation.ts`
- **API:** `inspectPdfFile`, `mergePdfDocuments`, `splitPdfDocument`, `transformPdfPages`, `PdfInspectionError`
- **Consumers:** `PDF Merger & Splitter` (`/utilities/pdf-organizer`); planned: worksheet assembly & slide packet export
- **Dependencies:** `pdf-lib@1.17.1` (MIT, lazy-loaded on demand)
- **Runtime:** Pure JS (`Uint8Array` / `Blob`), compatible with browser, Web Workers, Vitest, and Next static export
- **Tests:** `apps/lycium-web/src/runtime/pdfMutation.test.ts`
- **Known limits:** Always produces **derivative** PDFs and never alters Library originals. Explicitly rejects encrypted PDFs (`isEncrypted`), corrupted headers, and warns/blocks silent invalidation of signed PDFs or uncopyable streams rather than silently stripping protections.

### `SVC-06C` — Rights-Attributed Passage Indexing
- **Location:** `scripts/library/build_pdf_search_index.py`, `apps/lycium-web/scripts/library/extractPdfPageText.mjs`
- **API:** Build page-level passages and outline content for an exact edition, with stable physical-page anchors, source URL, edition fingerprint, license, and attribution on every passage. `--extractor pdfjs` opts into the existing Reader text layer and reports blank/image-only skipped pages; pypdf remains the default.
- **Consumers:** Library full-text search and source-grounded retrieval, after content review and import.
- **Dependencies:** pypdf; optional existing `pdfjs-dist@6.2.108` (Apache-2.0).
- **Tests:** `scripts/library/test_build_pdf_search_index.py`
- **Status:** Candidate generation only. Current outputs remain `review-required`; a local index artifact is not production indexing.
- **Known limits:** Page coverage is not a content-quality score. Image-only pages, layout artifacts, mathematical notation, replacement characters, and reading order require review. Original PDFs remain authoritative and are not replaced by extracted text.

### `SVC-08` — Shared Visualizations & Canvas Primitives
- **Location:** `apps/lycium-web/src/components/Utilities/UtilityLineChart.tsx`, `MathAnalysisUtilities.tsx` (`DistributionGraph`), `Blackboard/`, `Slideshow/`, and the Fabric canvas editor in `VectorStudioUtility.tsx`
- **Consumers:** Finance, Floor Plan Designer, Kinematics, Probability Distributions, Hypothesis Testing, Image Crop & Redactor, Slideshow, Blackboard, Mind and Concept Map, Diagram Studio, Architecture Designer, Database Designer, Vector Studio, UI Designer
- **Dependencies:** SVG/HTML5 2D Canvas, `function-plot`, `@xyflow/react`, existing `fabric@7.4.0`
- **Runtime:** Pure client-side SVG/Canvas; Fabric loads on demand in the vector/UI workspaces; static-export safe
- **Tests:** Utility domain/chart model tests + `blackboardShapeRecognition.test.ts`, `slideshowModel.test.ts`
- **Known limits:** Image Canvas redaction re-encodes raster output (stripping EXIF metadata intentionally) rather than layered non-destructive vector PDF overlays.

### `SVC-10` — Shared 3D Viewport and Studio Scene Primitives
- **Location:** `apps/lycium-web/src/components/Utilities/threeDViewportFramework.ts`, `threeDStudioTypes.ts`, `threeDStudioGeometry.ts`, `threeDStudioTransforms.ts`, `threeDStudioModel.ts`, `threeDStudioRuntime.ts`, `threeDStudioStorage.ts`, `threeDStudioInterchange.ts`, and `ThreeDStudioViewport.tsx`
- **API:** Model-independent `ThreeDViewportFramework` supplies the WebGL renderer/scene lifecycle, perspective and orthographic cameras, OrbitControls, TransformControls, smooth view navigation, framing, generic ray picking, resize, and disposal. Model-independent transform helpers calculate world matrices, select hierarchy roots, preserve transforms across reparenting, and convert world deltas to local transforms. `threeDStudioTypes.ts` defines the versioned `lycium-3d-scene` contract; `threeDStudioGeometry.ts` implements polygon topology; `threeDStudioModel.ts` validates deterministic commands and exposes headless `threeDStudioAgentApi.inspect/select/execute/transaction`. Studio storage uses IndexedDB; interchange supports GLTF/GLB, OBJ, STL, and native scenes.
- **Dependency direction:** `ThreeDViewportFramework` depends on Three.js only and has no React or Studio-document imports. Studio runtime composes that viewport with the scene contract and topology adapter. Future applications supply their own scene/document and selection/command semantics rather than importing `threeDStudioModel.ts` as their domain model.
- **Consumers:** 3D Studio and an internal development-only independent viewport consumer. Future CAD, animation, architecture, robotics, and scientific visualization applications may reuse the viewport/transform seams while retaining independent authoritative domain documents.
- **Dependencies:** `three@0.187.0` and `@types/three@0.187.0`; Three.js core plus official OrbitControls, TransformControls, GLTF/OBJ/STL loaders and exporters (MIT).
- **Runtime:** Client-only WebGL, dynamically loaded from the static-export-compatible utility route. Serializable scene documents remain authoritative; Three.js objects are disposable runtime projections. Browser project persistence uses IndexedDB.
- **Coordinate contract:** Right-handed, Y-up coordinates; scene dimensions use meters. Interchange adapters convert or explicitly warn when a source format has no unit metadata.
- **Tests:** `threeDStudioModel.test.ts`, `threeDStudioInterchange.test.ts`, and `threeDViewportFramework.test.ts`; browser routes in `e2e/three-d-studio.spec.ts` verify Studio and the independent viewport consumer.
- **Coordinate contract:** 3D Studio stores right-handed Y-up coordinates in meters and XYZ Euler rotations in degrees. The Three.js boundary converts rotations to radians; parent-space operations preserve world matrices when a TRS representation exists and return an explicit error if the move would require shear.
- **Runtime contract:** the scene document remains authoritative. The viewport reconciles scene objects incrementally and disposes replaced/removed GPU resources. Imported coincident vertices are welded within a fixed 1e-6 model-unit tolerance, degenerate triangles are omitted with warnings, and unsupported root objects are not silently skipped.
- **Known limits:** This is a creative polygon-mesh foundation, not a CAD kernel. Current topology commands provide bounded face extrusion/subdivision/deletion and vertex movement; robust bevel/inset, boolean operations, UVs, textures, rigging, and animation are deferred. The generic selection/transform seams are established, but reusable box/lasso selection, application-defined snapping providers, and CAD constraints are not. CAD must maintain exact B-rep and parametric feature state separately; a tessellated mesh is only its display/export representation.

### `SVC-11` — Dockable Workbench Layout Contract
- **Location:** `apps/lycium-web/src/runtime/workbenchModel.ts`; React host in `apps/lycium-web/src/components/Workbench/DockableWorkbench.tsx`
- **API:** Framework-independent panel, placement, preset, and saved-layout contracts plus validation and stable panel identity helpers. Dockview is the current UI adapter for tabs, splits, drag/drop, resize, collapse, maximize, and popout.
- **Consumers:** Code Studio; available to other Lycium Studios when they need a docked workspace, while retaining each tool's own panels and document state.
- **Dependencies:** `dockview-react@8.11.1` (MIT core) only in the host adapter; the layout model has no React dependency.
- **Runtime:** Browser client with versioned local layout storage; static-export compatible.
- **Tests:** `apps/lycium-web/src/runtime/workbenchModel.test.ts`, `e2e/code-studio-workbench.spec.ts`.
- **Known limits:** This is workspace composition, not a full application/extension host. It does not own domain documents or panel persistence beyond layout state.

### `SVC-12` — Browser-Local Terminal Session Contract
- **Location:** `apps/lycium-web/src/runtime/terminalSessionService.ts`; Code Studio virtual filesystem adapter in `browserFilesystemTerminal.ts`
- **API:** Generic typed session lifecycle, command history, cancellation, output, working-directory context, and backend interface. The Code Studio adapter mutates its existing project VFS; xterm.js is the current terminal presentation.
- **Consumers:** Code Studio. Other browser-local tools may reuse the session model with their own explicit command backend.
- **Dependencies:** UI-independent TypeScript contract; `@xterm/xterm@6.0.0` plus fit/search/web-links addons in the Code Studio UI.
- **Runtime:** Browser-only and local. No OS process, shell, package installation, or server terminal is claimed.
- **Tests:** `terminalSessionService.test.ts`, `browserFilesystemTerminal.test.ts`, and `e2e/code-studio-workbench.spec.ts`.
- **Known limits:** Commands are constrained to the configured backend; Code Studio supports project file operations only.

### Code Studio browser build and execution primitives

- **Location:** `apps/lycium-web/src/components/Utilities/codePlaygroundCompiler.ts`, `apps/lycium-web/src/runtime/codeStudioExecutions.ts`, and `apps/lycium-web/src/runtime/codeStudioAgent.ts`.
- **Consumers:** Code Studio workspace, permission-aware agent operations, and executable Slideshow demonstrations using the same compiler.
- **Capabilities:** Bounded browser compilation and caching, explicit entry builds, structured diagnostics, isolated test execution and execution records. These are browser capabilities, not Node processes or a general package installer.
- **Limits:** CDN dependency availability is external; browser isolation is not OS isolation. Reuse the compiler and artifact contracts where applicable rather than assuming support for arbitrary server code.
- **Verification:** Compiler and runtime unit tests plus `e2e/code-studio-agent.spec.ts` and `e2e/code-studio-lecture-demo.spec.ts`. See `docs/architecture/code-studio-2-parity.md` for measured results and release gates.

### Code Studio project change journal and asset workflows

- **Location:** `apps/lycium-web/src/runtime/codeStudioWatch.ts` and `apps/lycium-web/src/components/Utilities/codeStudioProjectImports.ts`.
- **Consumers:** Permission-aware agent change polling and the Code Studio workspace respectively.
- **Limits:** The journal is bounded and session-local, not a persistent filesystem watcher. Archive imports are bounded to 512 entries and 10 MiB expanded. Asset previews and Python execution load on demand; Python uses the existing Pyodide runtime.
- **Verification:** `codeStudioProjectImports.test.ts`, agent tests and desktop/mobile browser acceptance in `e2e/code-studio-agent-export.spec.ts` and `e2e/code-studio-playground.spec.ts`.

### `SVC-13` — Timed Assessment Attempt and Results Model
- **Location:** `apps/lycium-web/src/components/Assessments/fullLengthExam.ts`; blueprint inputs in `docs/assessments/blueprints/`; grading and inventory in `examPrepEngine.ts`
- **API:** Deterministic blueprint module assembly, seeded question and answer ordering, serializable attempt state, timestamp-based section deadlines, interruption-safe transitions, per-question/module time accounting, raw skill/domain results in the shared player, revision-pinned generated questions, and weighted multipart grading with explicit carried-forward policies in `multipartGrading.ts`.
- **Consumers:** Assessment Library SAT and Enhanced ACT forms, generated mathematics practice, and the standalone assessment editor and player.
- **Dependencies:** Existing Assessment question bank, blueprint contracts, and math/grading engine; no new runtime dependency.
- **Runtime:** Browser-local attempt snapshot in `localStorage`; timers derive from absolute deadlines so refresh and background throttling do not extend a section.
- **Tests:** `fullLengthExam.test.ts` covers blueprint counts, deterministic non-duplicate assembly, module timing, breaks, question time accounting, and overdue background transitions.
- **Known limits:** Current forms are nonadaptive, raw-score only, and not empirically calibrated. Attempts recover on the same browser/device; cross-device sync and protected answer keys are not provided. Full browser acceptance and production deployment remain pending.

### `SVC-14` — Safe Spreadsheet Formula Evaluation
- **Location:** `apps/lycium-web/src/components/Utilities/spreadsheetStudioModel.ts`
- **API:** `evaluateSpreadsheetWorkbook` resolves a bounded, non-executable formula language with dependency caching, cross-sheet references, range aggregation, and explicit cycle/reference/value errors; `spreadsheetCellKey` provides stable result lookup.
- **Consumers:** Spreadsheet Studio and Financial Modeling Studio. Finance projections build a small workbook per scenario and use the same deterministic formulas instead of introducing a second evaluator.
- **Dependencies:** Pure TypeScript parser/evaluator; no runtime dependency.
- **Runtime:** UI-independent local computation; currently supports bounded A–Z columns and rows 1–40, suitable for the current 1–36-month model.
- **Tests:** `spreadsheetStudioModel.test.ts` and `financialModelingModel.test.ts` cover dependency and projection correctness.
- **Known limits:** Not Excel-compatible in full; formula set and worksheet dimensions remain intentionally bounded, and no spreadsheet file import/export is provided by the evaluator.

---

### Local list removal and recovery

- **Location:** `apps/lycium-web/src/components/Utilities/localListUndo.ts`
- **API:** `captureRemoval`, `restoreRemoval`, `restoreRemovals` preserve identity and neighboring-row order while restoring only explicitly removed records.
- **Consumers:** Event Planner, Family Organizer, Packing List.
- **Dependencies:** None; pure TypeScript, in-session recovery only; does not alter persistence or replace concurrent records.
- **Tests:** `localListUndo.test.ts`, `e2e/dec30-life.spec.ts`.

## Approved & Queued Shared Primitives (Implementation Roadmap Order)

| Priority | ID & Primitive | Chosen Runtime / Approach | Status | Primary Target Consumers |
| --- | --- | --- | --- | --- |
| **1a** | QR Matrix Generation (ordinary dependency, no wrapper service) | `uqr@0.1.3` (MIT, zero runtime deps, SVG & bit-matrix) | **Implemented** (`/utilities/qr-generator`) | `QR & Card Generator` |
| **1b** | `SVC-06B` PDF Mutation (separate from `pdfjs-dist` viewer) | `pdf-lib@1.17.1` (MIT) in `src/runtime/pdfMutation.ts` | **Implemented** (`/utilities/pdf-organizer`) | `PDF Organizer`, worksheet/packet export |
| **1c** | `SVC-01C` Educational Text Normalization (model-independent TTS preprocessing) | Pure TS STEM-to-spoken-language normalizer (`src/runtime/educationalTextNormalization.ts`: `H₂SO₄`, `x² + y² = z²`, `6.022 × 10²³`, `25 °C`, `Na⁺`, `∫₀¹ x dx`) | **Implemented** (wired into `speechService.ts` & `kleinPhonemizer.ts`) | `Speech Studio`, `Kokoro`, `Klein Flash`, `Lecture Player` |
| **2** | `SVC-09` Cross-Tool Artifact Handoff Protocol | Typed artifact envelopes (`schemaVersion`, `type`, `provenance`, `sourceRef`) backed by IndexedDB for payloads over 64 KiB + registry capability metadata | **Implemented for Code Studio → Slideshow** (2 MiB artifact cap; other consumers remain queued) | `Code Studio`, `Slideshow`; next: `Syllabus Extractor`, `Transcription Studio`, `Notebook`, `Flashcards`, `Speech Studio`, `Practice` |
| **3** | `SVC-03` Audio Decode, Normalization & Resample | `src/runtime/audioProcessing.ts` (`decodeAudioBlobToMono16k`, `resampleLinearMono`, `normalizePeak`, `chunkMonoAudio`) | **Implemented** | `Transcription Studio`, future audio tools |
| **4** | `SVC-02` Speech Recognition (ASR) | `src/runtime/asrService.ts` + `asr.worker.ts` (`@huggingface/transformers` Whisper ONNX, WebGPU/WASM fallback, timestamps) | **Implemented** | `Transcription Studio` |
| **5a** | Browser Relational SQL Engine | `src/runtime/pgliteDatabaseClient.ts` (`@electric-sql/pglite`, PostgreSQL-WASM, IndexedDB VFS, dedicated worker) | **Implemented** | Database Studio, Database Designer |
| **5b** | Browser Analytical SQL Engine | `src/runtime/duckdbClient.ts` (`@duckdb/duckdb-wasm`, project-scoped schemas, CSV/JSON/Parquet) | **Implemented** | SQL Scratchpad, future data analysis workflows |
| **5c** | Shared SQL Editor | `DatabaseStudioSqlEditor.tsx` (CodeMirror SQL language, schema-aware completions, run-selection shortcut) | **Implemented** | Database Studio, SQL Scratchpad |
| **6** | `SVC-11` Dockable Workbench Layout Contract | Generic panel/preset model, validation, and Dockview host adapter | **Implemented** (Code Studio) | Code Studio; future professional Studios |
| **7** | `SVC-12` Browser-Local Terminal Session Contract | Generic session lifecycle and explicit backend interface; xterm.js presentation | **Implemented** (Code Studio VFS adapter) | Code Studio; future local runtimes |
| **8** | `SVC-13` Timed Assessment Attempt and Results Model | Blueprint-driven deterministic forms, timestamp timers, persisted attempt state, raw domain/skill reporting | **Implemented for nonadaptive SAT and ACT core previews**; browser acceptance and deployment pending | Assessment Library; future blueprint-backed exams |

## Deferred Capabilities (Research Before Committing)

| ID & Primitive | Decision | Research Gate |
| --- | --- | --- |
| `SVC-07` Local LLM Inference | **Deferred after candidate evaluation** | Candidate evidence is recorded in [Code Studio's model evaluation](architecture/code-studio-local-completion-evaluation.md). Tested ~100M candidates fail usefulness, artifact, or license gates; expanded 150–500M research found Qwen2.5-Coder-0.5B but its ONNX derivative licensing and ~487 MB artifact still need review and browser benchmarks. Do not add a model runtime until a candidate passes the acceptance gates. |
| `SVC-04` AI Image Processing | **Deferred** | Benchmark ONNX model sizes, weights/licenses, tiled memory, and browser runtime speed (non-AI 2D Canvas utilities use `SVC-08`). |

---

## Application-local capability discovery

The [Primitive Value assessment catalog](tools/primitive-value/methodology.md) links application-local capabilities to their owners, contracts, evidence, limitations and potential consumers. These entries do not imply shared extraction. The [portfolio report](tools/primitive-value/portfolio.md) distinguishes source review from unassessed applications. Existing shared primitive entries remain authoritative for independently reused infrastructure.

## Code Studio compilation checkpoint

The application-local `playgroundPipeline`, `playgroundCssProcessing`, `codePlaygroundCompiler` and `playgroundExport` compose source transformations, optional browser-target CSS processing, source maps and portable output. Preview, export and compiled-source inspection share this pipeline. The existing sandbox embed consumes it for educational handoffs. This is a reusable application-local candidate, not a new cross-product service; browser-specific execution and external network limits remain explicit.
