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
| **Local SQL-on-CSV / JSON Scratchpad** | Run browser-local `SELECT`, `GROUP BY`, and `JOIN` queries over dropped CSV/JSON datasets. | Extends `CsvJsonUtility`; uses lazy `@duckdb/duckdb-wasm` (`src/runtime/duckdbClient.ts`). | **Implemented (`/utilities/sql-scratchpad`)** — live browser review pending |
| **Private PDF Merger, Splitter & Organizer** | Merge, split, rotate, and reorder PDF pages in-browser without uploading homework to external sites. | Overlaps `TOOL-031` / `TOOL-033`; uses `SVC-06B` (`src/runtime/pdfMutation.ts`, `pdf-lib`) separate from `pdfjs-dist` preview. | **Implemented (`/utilities/pdf-organizer`)** — live browser review pending |
| **Local Lecture & Voice-Note Transcriber** | Transcribe recorded lectures and voice memos locally with timestamps and send to `Notebook` / `Flashcards`. | Maps directly to `TOOL-002` + `TOOL-037`; uses `SVC-03` (`audioProcessing.ts`) + `SVC-02` (`asrService.ts`). | **Implemented (`/tools/transcribe`)** — live browser review & `SVC-09` handoff pending |

### Missing core capabilities summary

- **Already available today:** Deterministic TS domain-model pattern (`src/components/Utilities/*`), shared accessible SVG chart primitives (`UtilityLineChart.tsx`, `DistributionGraph`), browser `speechService` TTS + `@breezystack/lamejs` MP3 encoding (`SVC-01`), Web Audio synthesis (`AmbientSound`), `pdfjs-dist` read/render + `pdf-lib` mutation (`SVC-06B`) + `fflate` zip, `uqr` QR encoding, `Intl.DateTimeFormat` timezone data, HTML5 2D Canvas, and `localStorage` persistence. See [shared-primitives.md](shared-primitives.md) for APIs and constraints.
- **Queued approved primitives (see [shared-primitives.md](shared-primitives.md)):**
  1. **`SVC-09` Cross-Tool Artifact Handoff Protocol (Next):** Typed artifact envelopes (`schemaVersion`, `provenance`, `sourceRef`) with IndexedDB backing for large blobs.
  2. **`SVC-03` Audio Decode / Resample Pipeline:** `AudioContext.decodeAudioData`, normalization, and 16 kHz mono PCM resampling/chunking.
  3. **`SVC-02` Speech Recognition (ASR runtime):** Model-independent interface initially backed by `@huggingface/transformers` Whisper ONNX worker.
  4. **Analytical SQL Engine:** Lazy-loaded `@duckdb/duckdb-wasm` verified against static export.

## Jellykit catalog review (2026-12-11)

Reviewed Jellykit's [PDF](https://jellykit.net/pdf/), [data](https://jellykit.net/data/), [developer](https://jellykit.net/developer/), [text](https://jellykit.net/text/), [image](https://jellykit.net/images/), [design](https://jellykit.net/design/), [media](https://jellykit.net/media/), [utility](https://jellykit.net/utilities/), [file](https://jellykit.net/files/), [security](https://jellykit.net/security/), and [career](https://jellykit.net/career/) catalogs. The site reports hundreds of browser-local tools. This is a feature-discovery review, not evidence that every listed tool is accurate, accessible, maintained, or useful to Lycium. Candidates below were checked against Lycium's registry, tool metadata, Mini-SaaS overlap decisions, and [shared primitives](shared-primitives.md). Additions extend an existing workflow wherever that is the smaller useful product.

### Useful additions and refinements

| Priority | Tool / workflow | User task | Smallest useful scope and Lycium reuse |
| --- | --- | --- | --- |
| **P1** | **Dataset profiling in Spreadsheet Studio** | Understand an unfamiliar CSV/TSV dataset before analyzing it in a lab, course project, or research assignment. | **Initial slice implemented:** inferred column types, filled/missing/unique/duplicate counts, numeric range/mean, and optional whitespace/blank-row cleanup on CSV export. Profiling uses calculated local sheet values; charts and broader distribution summaries remain future work. |
| **P1** | **Color-vision accessibility preview** | Check whether a scientific chart, slide, or course image still communicates when viewed with common color-vision deficiencies. | **Initial slice implemented:** Normal, protanopia, deuteranopia, tritanopia, and grayscale previews for sample text and generated palette swatches. WCAG results remain based on original colors. Uploaded-image preview remains future work; simulations are approximate and not an accessibility verdict. |
| **P2** | **Accessible document preflight** | Find preventable accessibility and reading problems in a PDF before assigning or publishing it. | Extend the existing PDF workflow to report verifiable checks such as missing document metadata, pages without selectable text, unusual page geometry, and tagging signals when available. Give actionable findings and limitations; never claim PDF/UA or WCAG certification. Reuse `SVC-06A` PDF.js and `SVC-06B` only where mutation is necessary. |
| **P2** | **Audio cleanup in Audio Editor** | Prepare a lecture recording, language-practice clip, interview, or voice note for listening or transcription. | Add waveform-based range selection, silence trimming, peak normalization, and joined clips with preview and undoable edits. Reuse the existing Audio Editor and `SVC-03` decode/normalization functions; research codec and export limits before expanding formats. |
| **P2** | **Video frame capture and contact sheets** | Review a lecture or demonstration and capture timestamped frames for notes, presentations, and study guides. | Add frame selection by timestamp or interval, preview, captioned contact sheets, and image export to the planned Video Editor workflow. Use the browser video element and `SVC-08` Canvas; do not imply that frame extraction edits or republishes the source video. |
| **P3** | **Local file inspector** | Identify an unfamiliar download and check its actual type, size, metadata, and integrity before opening or sharing it. | Show detected format from file signatures, extension mismatches, basic metadata, and a checksum, with a clear unsupported-format state. Reuse File APIs and the existing checksum utility; do not upload file contents. |
| **P3** | **Resume and application review** | Improve a resume or cover letter against a specific role while keeping personal information private. | Provide transparent structure, clarity, repetition, and job-description keyword observations with editable suggestions. Reuse Writing Clarity and Job Application Tracker. Do not claim an ATS score, hiring probability, or guaranteed outcome. |

### Existing work confirmed; do not add duplicate products

- **PDF:** PDF Organizer, PDF Page Extractor, PDF/Image conversion, and OCR Scanner already exist. The planned [PDF Editor (`TOOL-031`)](mini-saas/products/tool-031-pdf-editor.md) already covers annotation and page operations; [OCR Scanner (`TOOL-032`)](mini-saas/products/tool-032-ai-ocr-scanner.md) already covers document scanning and PDF inputs. Treat highlighter/notes, secure redaction, and OCR quality as scoped requirements or future refinements of those tools, not separate PDF products. Keep Library originals immutable.
- **Data and code:** Spreadsheet Studio, SQL Scratchpad, CSV/JSON conversion, charts, statistics, hypothesis testing, JSON tools, regex, text diff, encoding, and Code Sandbox cover the strongest study and development use cases. Prefer the Spreadsheet Studio profiling enhancement above over copying Jellykit's many single-purpose CSV/JSON converters.
- **Images and design:** Image conversion, metadata inspection/removal, redaction, Screenshot Studio, and Color Contrast Studio already cover the relevant asset workflows. The color-vision preview is the distinct accessibility gap.
- **Learning and media:** Citation Formatter, Reference Manager, Markdown Editor/Table Generator, speech, transcription, screen recording, Audio Editor, Notebook, and course playback are implemented or separately tracked. Video frame capture belongs in the planned Video Editor rather than a second media application.
- **File management:** Batch rename and duplicate-file finding are already in [the expansion backlog](tools/expansion-backlog.md); add format inspection as the complementary, bounded utility above.

### Deliberately excluded

Do not copy Jellykit's social-post and birthday generators, cosmetic text effects, SEO/ad-marketing helpers, repetitive format-conversion wrappers, or business templates without a concrete Lycium learner or educator workflow. QR scanning is also omitted because device cameras already handle the common case and Lycium has a QR generator. A generic one-click workflow builder remains covered by the existing cross-tool handoff roadmap, not a second pipeline system.

## Existing tool improvements

- [Blackboard materials, surfaces, and animation](tool-development.md#blackboard-development-backlog)
- [Native scientific tools and unified lecture playback](course-production/native-tools-and-lecture-player-plan.md)

### Notebook Studio follow-ups

The Jupyter-compatible V1 implementation is in place. Advance these only when course authoring or learner use demonstrates the need:

| Priority | Follow-up | Why it is useful | Reuse / constraint |
| --- | --- | --- | --- |
| **P1** | Browser verification matrix for the pinned Pyodide packages and supported browsers | Catch CDN, memory, compatibility, and interruption problems before notebooks become course dependencies. | Extend the Notebook Studio Playwright coverage; verify Chrome, Safari, and Firefox, rather than adding a second runtime. |
| **P2** | Read-only and editable notebook embeds for courses | Let instructors provide a reproducible computation and learners keep their own copy. | Use the existing iframe host and versioned educational artifact model; do not execute student code in a trusted Lycium origin. |
| **P2** | Notebook outline and lightweight variable inspector | Help learners navigate longer analyses and inspect their own kernel state. | Build on cell metadata and the existing isolated runtime protocol; expose only bounded, serializable values. |
| **P3** | Optional richer Jupyter MIME outputs and widgets | Improve interoperability for existing notebooks beyond static text, dataframes, and images. | Add individual safe renderers only when a teaching workflow needs them; maintain strict output isolation and sanitization. |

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
