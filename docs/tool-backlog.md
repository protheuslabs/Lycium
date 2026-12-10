# Lycium tool backlog

Proposals for new studios and utilities belong here. The [tool development guide](tool-development.md) defines the two categories. For each proposal, record the learner task, the smallest useful version, and what existing tools or libraries could support it. Entries are candidates for future work. The [delivery roadmap](v1-priorities.md) sets the active priorities.

The [Mini-SaaS Product Initiative](mini-saas-product-initiative.md) is the detailed dependency roadmap for its 50 products. Use its product overlap decisions and status to avoid adding a duplicate studio or utility.

Use the [software discovery source registry](software-discovery-sources.md) to research product opportunities, competitors, reusable implementations, and primary-source evidence before promoting new backlog work.

## Proposed studios

| Tool | Learner task | Proposed first version |
| --- | --- | --- |
| **Circuit Studio** | Build simple circuits and predict how changing a component affects current and voltage. | Add an editable schematic for introductory DC circuits with wires, resistors, switches, and an ideal voltage source. Support series and parallel examples and show voltage and current at selected points. Evaluate existing circuit solvers and validate results against hand calculations for the reference examples. |
| **Animation Studio** | Author reusable visual explanations of a process or change for a lesson or demonstration. | Sequence a small set of objects or supported native tool states on an editable timeline. Start with position and opacity changes, play, pause, and deterministic seeking. Reuse the native rendering and playback work planned for Slideshow, which can place a finished animation in a lecture. Use one short educational sequence to test whether a dedicated editor is useful. |

## Proposed utilities

Track implementation candidates and verified completion in the [utility implementation checklist](utility-implementation-checklist.md). Add focused proposals there when they fit Quick Tools and benefit from a standalone page. Check [Mini-SaaS Product Initiative](mini-saas-product-initiative.md) for overlap and the [Shared Primitive Catalog](shared-primitives.md) before implementing new shared capabilities.

### Student & Gen Z utility candidates (2026-12-09)

| Utility / Workflow | Target user task | Overlap / Shared capability need | Readiness |
| --- | --- | --- | --- |
| **Hypothesis Testing & Confidence Interval Calculator** | Run 1-/2-sample *t*-tests, *z*-tests, $\chi^2$, ANOVA, and CIs with shaded *p*-value tails and plain-English decisions. | Reuses SVG distribution chart patterns (`ProbabilityDistributionUtility`, `DescriptiveStatisticsUtility`); pure TS math (`jStat` or exact CDF helpers). | **Implemented (`/utilities/hypothesis-testing`)** — ANOVA & live browser review pending |
| **Regex Tester & Explainer** | Test regular expressions live with capture groups, cheatsheets, and token-by-token explanations. | Standalone utility; pure TS/RegExp + deterministic AST explainer. Zero new deps. | **Implemented (`/utilities/regex-tester`)** — live browser review pending |
| **Boolean Algebra & Truth-Table Playground** | Parse boolean formulas (`(A & B) \| !C`) into interactive truth tables, K-maps, simplified expressions, and small gate diagrams. | Complements `NumberBaseUtility`; pure TS boolean solver + SVG gates (lighter than `Circuit Studio`). | **Implemented (`/utilities/boolean-algebra`)** — K-map grid & live browser review pending |
| **Writing Clarity & Essay Check** | Highlight passive voice, repeated phrases, sentence pacing, and readability locally without cloud uploads. | Lightweight deterministic step toward `TOOL-035`; extends `WordCounterUtility` (`AcademicUtilities`). | **Implemented (`/utilities/writing-clarity`)** — live browser review pending |
| **Syllabus-to-Schedule Extractor** | Parse pasted course syllabus dates and exam weights into study milestones and load charts. | Feeds `ExamCountdown`, `AcademicPlanner`, and `StudyTaskManager`. Deterministic parser ready now; messy unstructured syllabi would benefit from `SVC-07`. | **Implemented (`/utilities/syllabus-extractor`)** — `SVC-07` fuzzy parsing optional |
| **Roommate & Group Expense Splitter** | Track shared bills, split unequal items/tax/tip, and compute minimum-transfer settlements. | Standalone utility (`Business & Finance` / `Study & Teaching`); pure TS settlement algorithm + `localStorage` (`SVC-09`). | **Implemented (`/utilities/expense-splitter`)** — live browser review pending |
| **Timezone & Group-Meeting Overlap Finder** | Compare 2–5 timezones and paint mutual free slots for remote study/club/project teams. | Standalone utility; uses native `Intl.DateTimeFormat` IANA APIs. Zero new deps. | **Implemented (`/utilities/timezone-overlap`)** — live browser review pending |
| **Subscription Audit & "Hours-of-Work" Budget** | Track recurring subscriptions against hourly pay/allowance to show annual burn and hours-of-work cost. | Lightweight precursor inside `TOOL-045` scope; reuses Finance calculation patterns. | **Implemented (`/utilities/subscription-budget`)** — live browser review pending |
| **Color Palette & WCAG Contrast Studio** | Generate harmonious palettes and check WCAG AA/AAA contrast ratios for decks and flyers. | Connects cleanly with `Slideshow`; pure relative-luminance color math. Zero new deps. | **Implemented (`/utilities/color-contrast-studio`)** — live browser review pending |
| **Clean Image Crop, Resize & Redactor** | Blur/redact sensitive IDs/names on screenshots and crop/export social or slide aspect ratios locally. | Overlaps `TOOL-019` (`Professional Screenshot Studio`); reuses browser 2D Canvas (`SVC-08`) and EXIF-strip export. | **Implemented (`/utilities/image-redactor`)** — live browser review pending (`SVC-04` optional) |
| **QR Code & Shareable Link Card Generator** | Create offline SVG/PNG QR codes for links, club forms, or Wi-Fi credentials without tracking redirects. | Uses `uqr` (MIT, zero runtime deps) and contrast check from `colorContrastModel.ts`. | **Implemented (`/utilities/qr-generator`)** — live browser review pending |
| **Local SQL-on-CSV / JSON Scratchpad** | Run browser-local `SELECT`, `GROUP BY`, and `JOIN` queries over dropped CSV/JSON datasets. | Extends `CsvJsonUtility`; approved `@duckdb/duckdb-wasm` lazy runtime (Priority #5 in [shared-primitives.md](shared-primitives.md)). | **Approved (Priority #5)** — verify static export WASM load |
| **Private PDF Merger, Splitter & Organizer** | Merge, split, rotate, and reorder PDF pages in-browser without uploading homework to external sites. | Overlaps `TOOL-031` / `TOOL-033`; uses `SVC-06B` (`src/runtime/pdfMutation.ts`, `pdf-lib`) separate from `pdfjs-dist` preview. | **Implemented (`/utilities/pdf-organizer`)** — live browser review pending |
| **Local Lecture & Voice-Note Transcriber** | Transcribe recorded lectures and voice memos locally with timestamps and send to `Notebook` / `Flashcards`. | Maps directly to `TOOL-002` + `TOOL-037`; **missing `SVC-02` speech recognition (ASR)** runtime (`Transformers.js` + Whisper ONNX, chunked audio decoding via Web Audio/`SVC-03`). | **Blocked on `SVC-02` ASR runtime & `SVC-03` audio decode/resample** |

### Missing core capabilities summary

- **Already available today:** Deterministic TS domain-model pattern (`src/components/Utilities/*`), shared accessible SVG chart primitives (`UtilityLineChart.tsx`, `DistributionGraph`), browser `speechService` TTS + `@breezystack/lamejs` MP3 encoding (`SVC-01`), Web Audio synthesis (`AmbientSound`), `pdfjs-dist` read/render + `pdf-lib` mutation (`SVC-06B`) + `fflate` zip, `uqr` QR encoding, `Intl.DateTimeFormat` timezone data, HTML5 2D Canvas, and `localStorage` persistence. See [shared-primitives.md](shared-primitives.md) for APIs and constraints.
- **Queued approved primitives (see [shared-primitives.md](shared-primitives.md)):**
  1. **`SVC-09` Cross-Tool Artifact Handoff Protocol (Next):** Typed artifact envelopes (`schemaVersion`, `provenance`, `sourceRef`) with IndexedDB backing for large blobs.
  2. **`SVC-03` Audio Decode / Resample Pipeline:** `AudioContext.decodeAudioData`, normalization, and 16 kHz mono PCM resampling/chunking.
  3. **`SVC-02` Speech Recognition (ASR runtime):** Model-independent interface initially backed by `@huggingface/transformers` Whisper ONNX worker.
  4. **Analytical SQL Engine:** Lazy-loaded `@duckdb/duckdb-wasm` verified against static export.

## Existing tool improvements

- [Blackboard materials, surfaces, and animation](tool-development.md#blackboard-development-backlog)
- [Native scientific tools and unified lecture playback](course-production/native-tools-and-lecture-player-plan.md)

## Particle Studio follow-ups

Particle Studio V1 is implemented and verified as a seeded two-dimensional hard-disk gas model. The following capabilities are deferred until an instructional requirement justifies them:

- Lennard-Jones molecular dynamics, velocity-Verlet integration, and configurable attractive/repulsive forces.
- Scientifically grounded liquid and solid models; melting, freezing, and evaporation.
- Arbitrary containers, user-drawn barriers, small openings and effusion, semipermeable membranes, and osmosis.
- Local heat sources or sinks, density/temperature probes, and external force fields.
- Dissolution, simplified reaction kinetics, and dynamic equilibrium.
- Speed/energy distributions, exportable experiment measurements, and reusable simulation sequences.
- Molecule Studio visual assets, 3D particle rendering, and deterministically graded laboratory assignments.

Extend the existing Particle Studio document and validated command path only when needed; do not simulate unsupported phases or reactions with scripted particle motion.
