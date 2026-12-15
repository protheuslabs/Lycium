# Lycium Shared Primitive Catalog

Updated: 2026-12-09

**Before implementing any new tool capability, check this catalog and [the Mini-SaaS shared capability registry](mini-saas-product-initiative.md#shared-capability-registry) so tools compose existing browser-native primitives rather than duplicating audio, PDF, ASR, data, or handoff stacks.**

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

### `SVC-06A` — PDF Rendering & Text Extraction (Read-Only)
- **Location:** `apps/lycium-web/src/components/Library/LibraryPdfViewer.tsx`, `apps/lycium-web/src/components/Slideshow/presentationImport.ts`
- **API:** Dynamic `import("pdfjs-dist")` configured worker & page canvas/text rendering
- **Consumers:** `Library Reader`, `Slideshow` PDF slide import
- **Dependencies:** `pdfjs-dist@6.2.108` (Apache-2.0)
- **Runtime:** Browser + Web Worker; read-only parsing and canvas rasterization
- **Tests:** `apps/lycium-web/e2e/library-workspace.spec.ts`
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

### `SVC-08` — Shared Visualizations & Canvas Primitives
- **Location:** `apps/lycium-web/src/components/Utilities/UtilityLineChart.tsx`, `MathAnalysisUtilities.tsx` (`DistributionGraph`), `Blackboard/`, `Slideshow/`
- **Consumers:** Finance, Kinematics, Probability Distributions, Hypothesis Testing, Image Crop & Redactor, Slideshow, Blackboard
- **Dependencies:** SVG/HTML5 2D Canvas, `function-plot`, `@xyflow/react`
- **Runtime:** Pure client-side SVG/Canvas; static-export safe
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

---

## Approved & Queued Shared Primitives (Implementation Roadmap Order)

| Priority | ID & Primitive | Chosen Runtime / Approach | Status | Primary Target Consumers |
| --- | --- | --- | --- | --- |
| **1a** | QR Matrix Generation (ordinary dependency, no wrapper service) | `uqr@0.1.3` (MIT, zero runtime deps, SVG & bit-matrix) | **Implemented** (`/utilities/qr-generator`) | `QR & Card Generator` |
| **1b** | `SVC-06B` PDF Mutation (separate from `pdfjs-dist` viewer) | `pdf-lib@1.17.1` (MIT) in `src/runtime/pdfMutation.ts` | **Implemented** (`/utilities/pdf-organizer`) | `PDF Organizer`, worksheet/packet export |
| **1c** | `SVC-01C` Educational Text Normalization (model-independent TTS preprocessing) | Pure TS STEM-to-spoken-language normalizer (`src/runtime/educationalTextNormalization.ts`: `H₂SO₄`, `x² + y² = z²`, `6.022 × 10²³`, `25 °C`, `Na⁺`, `∫₀¹ x dx`) | **Implemented** (wired into `speechService.ts` & `kleinPhonemizer.ts`) | `Speech Studio`, `Kokoro`, `Klein Flash`, `Lecture Player` |
| **2** | `SVC-09` Cross-Tool Artifact Handoff Protocol | Typed artifact envelopes (`schemaVersion`, `type`, `provenance`, `sourceRef`) backed by IndexedDB for large blobs + registry capability metadata | **Approved next** | `Syllabus Extractor`, `Transcription Studio`, `Notebook`, `Flashcards`, `Slideshow`, `Speech Studio`, `Practice` |
| **3** | `SVC-03` Audio Decode, Normalization & Resample | `src/runtime/audioProcessing.ts` (`decodeAudioBlobToMono16k`, `resampleLinearMono`, `normalizePeak`, `chunkMonoAudio`) | **Implemented** | `Transcription Studio`, future audio tools |
| **4** | `SVC-02` Speech Recognition (ASR) | `src/runtime/asrService.ts` + `asr.worker.ts` (`@huggingface/transformers` Whisper ONNX, WebGPU/WASM fallback, timestamps) | **Implemented** | `Transcription Studio` |
| **5** | Browser Analytical SQL Engine | `src/runtime/duckdbClient.ts` (lazy-loaded `@duckdb/duckdb-wasm`, CSV/JSON/Parquet) | **Implemented** | `SQL Scratchpad` (`/utilities/sql-scratchpad`) |

## Deferred Capabilities (Research Before Committing)

| ID & Primitive | Decision | Research Gate |
| --- | --- | --- |
| `SVC-07` Local LLM Inference | **Deferred** | Benchmark quantized WebGPU model footprint, latency, browser support, and prompt reliability before adding a runtime. |
| `SVC-04` AI Image Processing | **Deferred** | Benchmark ONNX model sizes, weights/licenses, tiled memory, and browser runtime speed (non-AI 2D Canvas utilities use `SVC-08`). |
