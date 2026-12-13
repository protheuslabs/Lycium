# Lycium Mini-SaaS Product Initiative

Updated: 2026-12-07

This is the durable roadmap for the 50-product mini-SaaS initiative. It is planning and research documentation, not authorization to implement all products, publish incomplete routes, or provision services. Each product has one linked specification under [`docs/mini-saas/products`](mini-saas/products/). This index is the source of truth for portfolio priority and dependencies; the existing [tool backlog](tool-backlog.md) remains the repository’s general studio/utility proposal list.

## Strategic objective

Build useful standalone products for students, creators, young professionals, freelancers, and independent learners, including users who do not initially seek Lycium courses. Tools may contribute to acquisition, retention, differentiation, or reusable technology; they should not be deliberately crippled to force cross-promotion or registration.

This batch establishes an incremental roadmap. It does not create 50 runtime products. Complete an existing tool or shared capability before starting a dependent product, and favor validated user workflows over tool count.

## Educational workflow gap register

Use this section during recurring discovery and tool-improvement cycles to record high-value tasks that currently send students or educators to external software. Findings are hypotheses unless supported by direct user research or observed workflows. Keep detailed evidence and technical notes in the relevant existing tool metadata or `TOOL-###` product specification; this register is the cross-product index. Choose one response per gap: improve an existing tool, introduce a distinct tool, connect existing capabilities, or integrate an external service. Explicitly identify shared capability dependencies and the next evidence needed before implementation.

| Workflow gap | Users and external workflow | Current Lycium alternative and limitation | Preferred response / shared needs | Strategic importance and competitive target | Evidence and next validation |
| --- | --- | --- | --- | --- | --- |
| Turn lecture recordings into searchable study notes and review material | Students and educators may use transcription, caption, or meeting-note products, then copy transcripts into separate notes/flashcards. Specific products vary; current user evidence is not yet collected. | Lecture Player captions/narration are lecture-scoped; Notebook supports local notes, and Flashcards handles review, but no general media transcription workflow or direct transcript-to-note/card handoff exists. | Connect existing Notebook and Flashcards after establishing one Speech-to-Text capability (SVC-02); preserve transcript/audio timestamps and editable exports. | High: frequently crosses lecture, notes, and review. Target credible file transcription with reliable captions and a fast, transparent transcript-to-study workflow before claiming parity with TurboScribe/Otter/Descript. | Portfolio hypothesis dated 2026-12-08. Validate with student/educator interviews and representative recordings; see TOOL-002/003 and Notebook metadata. |
| Read course PDFs and web articles aloud with synchronized highlighting and resume position | Students and independent learners currently combine document readers, accessibility voices, and bookmark/history tools. No usage study identifies the leading external product for Lycium users. | Library PDF reading and shared Speech service exist, but document import/OCR, durable reading position/bookmarks, and synchronized highlighting are incomplete or unverified. | Improve Library Reader and connect it to shared Speech service; reuse PDF.js, assess OCR only for scanned documents, keep document/export data portable. | High: supports accessibility and long-form study. Target dependable document-to-audio reading with sentence highlighting and resumable progress comparable for the chosen scope to Speechify/NaturalReader. | Gap is grounded in current capability audit, external software examples are hypotheses. Validate import formats, screen-reader needs, and actual user reading sessions; see TOOL-001 and shared speech service docs. |
| Convert a study plan into scheduled focus sessions and track completion | Students commonly combine task apps, calendars, and focus timers; specific tools and frequency are unverified for Lycium users. | Task Manager, Academic Planner, Timeboxing Planner, and Pomodoro exist, but task/session/calendar interoperability is not established across all workflows. | Connect existing tools before adding another planner; define a user-controlled task/date/session handoff and portable local data. Avoid external calendar integration until permission and privacy requirements are clear. | High: cross-tool workflow can reduce repeated entry. Target a coherent local study plan → focus session → completion history journey comparable in usability to Todoist/TickTick plus focused timers. | Existing-product gap from code/metadata audit, not user-demand evidence. Validate repeated entry pain and desired calendar behavior in interviews; see task-manager, academic-planner, timeboxing and Pomodoro metadata. |
| Create, present, and share instructional material from one authored source | Educators may use presentation, whiteboard, recording, and LMS tools in sequence; product choices and handoff friction remain unmeasured. | Slideshow, Blackboard, Lecture Player, course authoring, and export paths exist but workflow continuity and interoperability require more audit. | Connect existing authoring and playback, add portable import/export/interchange where real workflows demand it; do not add a competing presentation generator. | High: central educator workflow. Target reliable transitions from editable instructional source to accessible learner playback, evaluated against PowerPoint/Google Slides/Gamma for a clearly bounded lesson workflow. | Strategic hypothesis dated 2026-12-08; validate with educator task observation and export/import round trips. See Slideshow metadata and unified lecture architecture. |

This is a prioritized starter register, not a comprehensive inventory or implementation commitment. Add rows only when a gap is evidenced or is a high-value, testable hypothesis; periodically close, split, reprioritize, or reject entries as evidence changes. Preserve external tool choice, data export, local privacy, and explicit approval for recurring costs.

## Repository audit and product overlap

The shared registry currently contains **66 utilities and 10 Studios (76 total)**. The registry, utility route, static route params, Tools directory, and dependency list were inspected. Current technology includes Kokoro through the shared browser-local `speechService`, PDF.js for the Library reader/PDF import, React Flow for Concept Map, and the Lycium Slideshow/Blackboard authoring and rendering surfaces. Existing work also includes Notebook, Academic Planner, Task Manager, Habit Tracker, Study Radio, Ambient Mixer, finance calculators, Reference Manager, and browser-local reader/planning workflows.

The point of overlap review is to compose capabilities without making every product one generic application:

| Initiative proposal | Existing Lycium capability | Roadmap disposition |
| --- | --- | --- |
| AI Text-to-Speech | Text-to-Speech Studio and shared Kokoro service | Improve the existing product and close its acceptance gaps. Do not add another speech runtime. |
| AI Speech-to-Text, captions, dubbing, meeting notes | Lecture Player captions and TTS exist; no general ASR service/product is registered | Establish SVC-02 once through Speech-to-Text, then compose transcript capabilities. |
| Audiobook Creator | TTS Studio, Library PDF reader, Notebook | Compose those workflows; add project/chapter management only where it fills a real gap. |
| Screenshot, social design, mockup, collage, room design | Blackboard, Slideshow, Concept Map, existing canvas/layout code | Reuse visual primitives; do not build a second canvas stack. Asset/model licenses remain open. |
| PDF Editor, OCR, converter, translator, document chat | Library uses PDF.js; Slideshow imports PDF; backend source extraction handles document text | Reuse extraction/rendering; preserve originals and scope each format. Editing existing PDF text is distinct from overlays. |
| Presentation Generator | Slideshow and provider-backed presentation authoring already exist | Expand Slideshow authoring; do not register a competing presentation generator. |
| AI Meeting and Lecture Notes | Notebook links to lesson notes; Lecture Player has authored narration/captions | Extend Notebook after ASR; do not duplicate lesson-note storage. |
| Job Application Manager | Task Manager has tasks, dates, priorities, and Kanban; job applications and employer/contact relationships have different record semantics. | Implemented as an expanded, local-first utility on the existing route with an IndexedDB CRM repository and typed operations; defer browser capture and account sync until user need is demonstrated. |
| Personal Finance Dashboard / Freelancer Business Manager | Finance calculators and Task Manager exist | Reuse calculation models; require separate review for financial aggregation, bank access, invoicing, and legal claims. |
| Digital Planner Designer | Academic Planner, Timeboxing Planner, Task Manager, Habit Tracker | Improve/export from those apps first; validate the distinct print/PDF layout workflow before a new product. |

Every product specification records its own audit, decision, status, dependencies, and next task. A “new product” entry is a proposal, not a claim that the route or service already exists.

## Shared capability registry

These are dependency records, not a mandate to build generic frameworks ahead of the first real consumer. Add a reusable abstraction when the initial product proves the need or a second consumer justifies it.

| ID | Capability | Current Lycium state | Establish through / key decisions |
| --- | --- | --- | --- |
| SVC-01 | Speech synthesis | Existing shared `speechService`; Kokoro is browser-local; TTS Studio uses it. | TOOL-001. Retain one inference engine; verify voice quality, memory, speed, export, device fallback, and worker lifecycle. |
| SVC-02 | Speech recognition | No general ASR runtime or product found in the registry. | TOOL-002. Compare browser-compatible ONNX/Whisper options, licenses, timestamps, model size, performance, cancellation, and long-form behavior. |
| SVC-03 | Audio processing | Web Audio exists in Study Radio/Ambient Mixer; WAV/Blob processing exists in TTS. No general decode/resample/encode pipeline. | TOOL-004/010 incrementally. Evaluate Web Audio, WebCodecs, DSP/WASM, and explicit MP3 encoder licensing. |
| SVC-04 | Image processing | No general image processing or neural inference service found in installed web dependencies. | TOOL-011. Compare models, weights, licenses, browser support, image quality, tiled inference, and memory. |
| SVC-05 | Video processing | Native playback exists; no general demux/edit/export pipeline found. | TOOL-026/024/025 feasibility. WebCodecs supplies frame/audio encode/decode APIs, not file muxing/demuxing; runtime codec support varies. |
| SVC-06 | Document processing | PDF.js is installed for rendering/reading; backend source extraction has PDF/document paths. No general editing/conversion/OCR product service. | TOOL-031/032/033. Reuse PDF.js; compare PDF mutation/OCR/conversion libraries and preserve editability and originals. |
| SVC-07 | Local language model inference | No shared browser-local LLM runtime found. Existing authoring requests use distinct backend/provider workflows. | Introduce only for a product whose local model, user-provided key, or explicitly approved host is feasible; measure resource and privacy boundaries. |
| SVC-08 | Graphics, canvas, and layout | Slideshow, Blackboard, Concept Map/React Flow provide distinct reusable visual primitives. | TOOL-019/018/020/028. Compose existing canvases before adding a parallel editor framework. |
| SVC-09 | Structured workspace and persistence | Browser-local state and account-backed learner records exist per feature; there is no universal workspace model. | Establish through a concrete product. Prefer portable local data; do not create an account requirement for local workflows. |
| SVC-10 | Publishing and hosted interaction | Lycium has API, Supabase, and authentication infrastructure; no approved mini-SaaS publishing/forms product or cost model is established. | TOOL-039/040/048 only after abuse, access, privacy, availability, and recurring costs are explicit and approved. |

### Technical feasibility findings

- Transformers.js documents browser inference using ONNX Runtime and includes ASR pipelines; actual model licensing, quality, download size, hardware support, and timestamps still need per-model validation. [Transformers.js overview](https://huggingface.co/docs/transformers.js/en/index), [pipeline docs](https://huggingface.co/docs/transformers.js/pipelines).
- WebCodecs can encode/decode audio and video frames in dedicated workers, but does not provide MP4/WebM demuxing or muxing. Supported codecs vary by browser/device; MDN documents no native MP3 encoder in WebCodecs. Video products therefore need an explicit container library and codec/runtime support checks, not only a WebCodecs call. [WebCodecs API](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API), [codec selection](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection).
- PDF.js is already installed and is a web PDF parser/renderer. It is not by itself a complete PDF editing/export layer. [PDF.js](https://mozilla.github.io/pdf.js/).
- The current web dependency set includes `kokoro-js`, `pdfjs-dist`, `fflate`, React Flow, and standard React/Next infrastructure. No Transformers.js, general video muxer, general audio encoder, general image model, or PDF mutation library was found in the web package at audit time. Check again before dependency changes.
- MP3 export cannot be promised just because browsers can play MP3. Evaluate an encoder and its code/license/size separately; WAV is an acceptable initial TTS export.

## Current external-reference research

Research is dated 2026-12-07. The candidate names in each product specification come from the initiative proposal; only the claims in this section are treated as verified. Free access varies by operation, account, plan, platform, and usage. This evidence does not generalize to unresearched competitor products.

| Product area | Current evidence and design implication |
| --- | --- |
| TTS | ElevenLabs Studio currently describes paragraph/voice editing, timeline/captions, and MP3/WAV export, with audio quality/format tied to plan. Free/Starter/Creator export is documented as 128 kbps MP3 or WAV sourced from 128 kbps; higher tiers list 16-bit/44.1 kHz WAV or 192 kbps MP3. Preserve a useful local path and describe actual quality. [Official Studio docs](https://elevenlabs.io/docs/eleven-creative/products/studio). |
| Speech recognition | Transformers.js supports browser-local ONNX inference and ASR pipelines. This is a technical candidate, not proof that every Whisper weight is browser-ready or licensed for Lycium. [Docs](https://huggingface.co/docs/transformers.js/en/index). |
| Automatic captions | Submagic currently offers captions and text-based trimming; its official pricing/help describes a limited free plan (15 credits/month, five uploads as stated by its help center). Product-specific current pricing should be rechecked at implementation time. [Product](https://www.submagic.co/apps/submagic), [pricing](https://www.submagic.co/pricing), [help](https://care.submagic.co/en/article/does-submagic-have-a-free-trial-7opyg3/). |
| Voice enhancement | Adobe Podcast Enhance currently offers a free account-based entry point and premium bulk/video/adjustment options with larger daily and file limits. The category is not uniformly paywalled; compare result quality and limits. [Official page](https://podcast.adobe.com/enhance/). |
| Background removal | Photoroom describes automatic cutout and follow-up background editing; its web app requires sign-in and exports count against a plan limit. This supports evaluating anonymous local processing, not assuming all competing tools require payment. [Help](https://help.photoroom.com/en/articles/13713828-remove-the-background-of-a-photo-with-background-remover-web-app), [product](https://www.photoroom.com/tools/background-remover). |
| Screenshot studio | Shots currently advertises screenshot styling, device/browser mockups, 3D perspective, layouts, image/video input, and on-device background removal. Current access/export quotas and asset licenses were not verified. [Feature overview](https://shots.playbookmedia.io/features), [product](https://shots.so/). |
| Screen recording | Loom currently advertises screen/camera/audio capture, edits, annotations, captions, and sharing. Its Starter page lists 25 videos/person, a five-minute recording limit, and 720p. A useful free tier exists alongside explicit constraints. [Pricing](https://www.loom.com/pricing), [recorder](https://www.loom.com/screen-recorder). |
| PDF editing | Smallpdf offers browser annotations without signup for light use; its Free tier has limited downloads/tools and Pro expands access. Its product distinction between overlays/annotations and editing existing PDF text should shape honest scope. [Annotator](https://smallpdf.com/pdf-annotator), [pricing](https://smallpdf.com/pricing). |
| Resume builder | Canva advertises a free template/drag-and-drop resume builder. Resume.io states that free downloads are TXT, with PDF/Word in premium plans. Free export varies by vendor and format. [Canva](https://www.canva.com/create/resumes/), [Resume.io help](https://help.resume.io/en/articles/3785152). |

The remaining candidate references in the 50 individual entries are **unverified**. Recheck vendor pages, actual product behavior, terms, platform support, and present quotas before using those products as product or paywall evidence.

## Dependency-driven roadmap

1. **Finish speech synthesis:** TOOL-001, then maintain SVC-01. This is an existing active product, not a greenfield utility. It unlocks audiobook, dubbing, and spoken interview workflows.
2. **Establish speech recognition:** TOOL-002 → TOOL-003, TOOL-021, TOOL-024, TOOL-037, TOOL-043, TOOL-008. Start with local file transcription and measured timestamps; do not fabricate word timing.
3. **Establish image processing:** TOOL-011 → TOOL-012/013/014/015/016 and TOOL-023. Validate models/licenses and representative outputs before extending the pipeline.
4. **Establish audio processing:** TOOL-004/010 → TOOL-005/006/007/029 and improved podcast/lecture workflows. Confirm audio container/export support before complex editing.
5. **Establish document processing:** TOOL-031/032/033 → TOOL-009/034/036/041/042. Define specific supported format pairs; avoid universal conversion claims.
6. **Establish video processing:** TOOL-026, TOOL-024, TOOL-025 → TOOL-003/021/022/023/028/029/030/008. Record permission, codec, memory, and container limitations.
7. **Independent low-dependency prototypes:** TOOL-019, TOOL-027, TOOL-041, TOOL-044, TOOL-046, TOOL-048 (local/export only), TOOL-049. Each still requires a concrete user-flow and licensing audit.
8. **Composite applications:** TOOL-006/008/018/022/030/036/037/038/039/040/043/045/047/050 follow the verified primitives they need. No speculative umbrella platform is planned.

## Prioritization and scoring

The initial order below follows the user’s supplied priority. Priority is a product hypothesis, not measured demand. Every individual difficulty score is a relative 1–5 estimate. Distribution potential is labeled as a hypothesis. At implementation selection, assess standalone usefulness, repeat use, organic discovery, paywall friction, demonstration potential, Lycium reuse, browser-local feasibility, dependency readiness, engineering difficulty, maintenance, recurring cost, and evidence confidence.

The [50-product scorecard](mini-saas/prioritization.csv) assigns 1–5 estimates for all 14 requested factors. For opportunity dimensions, 5 means more promising; for implementation difficulty, maintenance burden, and recurring cost risk, 5 means more costly/harder. These are subjective planning estimates—not market research, user analytics, a forecast, or a single weighted ranking. Do not sum them into false precision. Commercial demand, paywall friction, and acquisition potential stay low-confidence unless a product entry records current primary-source evidence.

| Rank | ID | Product | Main prerequisite / reason for order |
| ---: | --- | --- | --- |
| 1 | TOOL-001 | AI Text-to-Speech | Existing product; finish integrated generation, export, memory, quality, and compatibility acceptance. |
| 2 | TOOL-002 | AI Speech-to-Text | Establishes SVC-02 and unblocks captions, editing, notes, and interview practice. |
| 3 | TOOL-011 | AI Background Remover | Establish SVC-04 with a focused standalone value proposition. |
| 4 | TOOL-019 | Professional Screenshot Studio | Independent, low-service product with clear local export potential. |
| 5 | TOOL-004 | AI Voice Cleaner | Establish audio processing; model/license/perceptual feasibility first. |
| 6 | TOOL-003 | Automatic Subtitle Generator | Depends on reliable transcript segments and video handling. |
| 7 | TOOL-041 | Professional Resume Builder | Independent structured editor/export; competitor capabilities differ by free tier. |
| 8 | TOOL-031 | PDF Editor | Reuse PDF.js; mutation, forms, signatures, and security are substantial. |
| 9 | TOOL-012 | AI Image Upscaler | Depends on SVC-04 and memory/quality validation. |
| 10 | TOOL-026 | Screen Recording Studio | Browser permission and container feasibility before editor expansion. |

Full product identity, overlap audit, references/research state, prerequisites, implementation phases, experience, verification, priority, difficulty, blockers, and next action are tracked per item:

## Product specifications

The product files are the detailed backlog. Product state is deliberately proposal-only unless an entry says it expands an existing Lycium implementation.

| Product | Classification | Priority | Current status |
| --- | --- | --- | --- |
| [TOOL-001 — AI Text-to-Speech](mini-saas/products/tool-001-ai-text-to-speech.md) | utility | P1 — initial priority #1. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Existing product; current Text-to-Speech Studio is implemented, acceptance/research remain open. |
| [TOOL-002 — AI Speech-to-Text](mini-saas/products/tool-002-ai-speech-to-text.md) | utility | P1 — initial priority #2. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-003 — Automatic Subtitle Generator](mini-saas/products/tool-003-automatic-subtitle-generator.md) | studio | P1 — initial priority #6. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-004 — AI Voice Cleaner](mini-saas/products/tool-004-ai-voice-cleaner.md) | utility | P1 — initial priority #5. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-005 — Vocal and Instrument Splitter](mini-saas/products/tool-005-vocal-and-instrument-splitter.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-006 — AI Podcast Editor](mini-saas/products/tool-006-ai-podcast-editor.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-007 — Voice Changer](mini-saas/products/tool-007-voice-changer.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-008 — AI Video Dubbing](mini-saas/products/tool-008-ai-video-dubbing.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-009 — Audiobook Creator](mini-saas/products/tool-009-audiobook-creator.md) | studio | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-010 — Audio Mastering Studio](mini-saas/products/tool-010-audio-mastering-studio.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-011 — AI Background Remover](mini-saas/products/tool-011-ai-background-remover.md) | utility | P1 — initial priority #3. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-012 — AI Image Upscaler](mini-saas/products/tool-012-ai-image-upscaler.md) | utility | P1 — initial priority #9. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-013 — Magic Eraser](mini-saas/products/tool-013-magic-eraser.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-014 — Photo Restoration](mini-saas/products/tool-014-photo-restoration.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-015 — AI Photo Colorizer](mini-saas/products/tool-015-ai-photo-colorizer.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-016 — Product Photography Studio](mini-saas/products/tool-016-product-photography-studio.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-017 — Image-to-Vector Converter](mini-saas/products/tool-017-image-to-vector-converter.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-018 — Social Media Design Studio](mini-saas/products/tool-018-social-media-design-studio.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-019 — Professional Screenshot Studio](mini-saas/products/tool-019-professional-screenshot-studio.md) | studio | P1 — initial priority #4. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-020 — Mockup Generator](mini-saas/products/tool-020-mockup-generator.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-021 — Animated Video Captions](mini-saas/products/tool-021-animated-video-captions.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-022 — Automatic Short-Form Clip Creator](mini-saas/products/tool-022-automatic-short-form-clip-creator.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-023 — Video Background Remover](mini-saas/products/tool-023-video-background-remover.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-024 — Silence and Filler Word Remover](mini-saas/products/tool-024-silence-and-filler-word-remover.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-025 — Smart Video Reframing](mini-saas/products/tool-025-smart-video-reframing.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-026 — Screen Recording Studio](mini-saas/products/tool-026-screen-recording-studio.md) | studio | P1 — initial priority #10. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-027 — Teleprompter Studio](mini-saas/products/tool-027-teleprompter-studio.md) | studio | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-028 — Video Collage Studio](mini-saas/products/tool-028-video-collage-studio.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-029 — Audio Visualizer and Lyric Video Maker](mini-saas/products/tool-029-audio-visualizer-and-lyric-video-maker.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-030 — Browser Video Editor](mini-saas/products/tool-030-browser-video-editor.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-031 — PDF Editor](mini-saas/products/tool-031-pdf-editor.md) | studio | P1 — initial priority #8. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-032 — AI OCR Scanner](mini-saas/products/tool-032-ai-ocr-scanner.md) | utility | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-033 — Document Converter Studio](mini-saas/products/tool-033-document-converter-studio.md) | studio | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-034 — Document Translator](mini-saas/products/tool-034-document-translator.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-035 — AI Writing Assistant](mini-saas/products/tool-035-ai-writing-assistant.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-036 — Private AI Document Chat](mini-saas/products/tool-036-private-ai-document-chat.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-037 — AI Meeting and Lecture Notes](mini-saas/products/tool-037-ai-meeting-and-lecture-notes.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-038 — Presentation Generator](mini-saas/products/tool-038-presentation-generator.md) | studio | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Expand existing Slideshow authoring; do not create a competing presentation-generator route. |
| [TOOL-039 — Form and Survey Builder](mini-saas/products/tool-039-form-and-survey-builder.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-040 — Website and Portfolio Builder](mini-saas/products/tool-040-website-and-portfolio-builder.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-041 — Professional Resume Builder](mini-saas/products/tool-041-professional-resume-builder.md) | studio | P1 — initial priority #7. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-042 — ATS Resume Analyzer](mini-saas/products/tool-042-ats-resume-analyzer.md) | utility | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-043 — AI Interview Simulator](mini-saas/products/tool-043-ai-interview-simulator.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-044 — Job Application Manager](mini-saas/products/tool-044-job-application-manager.md) | larger application | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-045 — Personal Finance Dashboard](mini-saas/products/tool-045-personal-finance-dashboard.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-046 — Personal CRM](mini-saas/products/tool-046-personal-crm.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-047 — Freelancer Business Manager](mini-saas/products/tool-047-freelancer-business-manager.md) | larger application | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-048 — Link-in-Bio Builder](mini-saas/products/tool-048-link-in-bio-builder.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-049 — Digital Planner Designer](mini-saas/products/tool-049-digital-planner-designer.md) | studio | P2 — foundational or lower-dependency follow-on. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |
| [TOOL-050 — AI Interior and Room Designer](mini-saas/products/tool-050-ai-interior-and-room-designer.md) | studio | P3 — dependent backlog. Ranking is a provisional judgment from the user’s initial list, not measured demand. | Audit complete; proposed; implementation not started. |

## Distribution, privacy, and cost boundaries

- Existing standalone tool routes, registry-backed discovery, and sitemap behavior are the default distribution mechanism when a product is ready. Product metadata, direct route, user flow, accessibility, exports, and actual rendered experience are release gates.
- Keep local tools anonymous where feasible. Never collect text, recordings, personal documents, finance records, job-search data, or contact records by default.
- Local file/model processing is not assumed to be performant or private until network behavior, model source, caching, and device limits are verified.
- Public forms, hosted profiles, collaboration, cloud synchronization, or hosted AI require a separate SVC-10 design with privacy, authentication, abuse prevention, quotas, retention/deletion, operational support, and recurring cost.
- No external provider subscription, paid model, new hosted service, or recurring infrastructure is approved by this roadmap.

## Agent operability

For products that benefit from composition, specify supported operations and typed input/output contracts; include validation, deterministic operations, file/data portability, serialization, error states, and performance limits. For neural or probabilistic outputs, expose model/version/configuration and distinguish generated estimates from verified facts. Use the same product capabilities for human and agent workflows where it fits. Do not add an agent framework or require every micro-utility to participate.

## Unresolved questions and tracked research

- Which ASR and enhancement models permit the intended browser distribution and use, and what are measured cold/warm quality, speed, model download, and memory on representative devices?
- Can WebGPU/WASM support a reliable local background remover/upscaler without mobile memory failures? What are the exact weight/model licenses?
- Which audio/video muxing and encoding libraries are maintained, compatible, reasonably sized, and appropriately licensed? Which codecs work on the supported Lycium browsers?
- What outputs can PDF.js plus a suitable editor library preserve for forms, annotations, signed PDFs, encrypted files, and accessibility?
- Which among the proposed finance, career, and business workflows are useful without bank, ATS, email, or calendar integrations? These integrations raise privacy, vendor, and recurring-cost requirements.
- What is the least costly and safe path for public publishing/forms if local HTML/PDF export proves insufficient? No hosting decision has been made.
- Complete official-reference reviews for the unverified competitors in every product file and validate actual user needs before implementing beyond the current P1 sequence.

## Operating workflow

1. Choose an unblocked item and read its specification.
2. Confirm current repository state and directly inspect overlapping implementation.
3. Use the [software discovery source registry](software-discovery-sources.md) for product, competitor, user-evidence, library, model, and open-source leads. Verify capabilities, product terms, licenses, and costs at primary sources; record uncertainty and date.
4. Bound an independently useful first release and identify approved dependencies.
5. Implement only after the feasibility questions have evidence; add no placeholder route.
6. Add deterministic tests, integration and browser verification, output-quality review, responsive/light-dark inspection, and performance/memory measurement appropriate to the tool.
7. Update that product’s status, next task, acceptance evidence, and improvement history. Keep ongoing source findings in its specification or the corresponding existing tool metadata; do not promote every discovery.

See [tool development](tool-development.md), [the general tool backlog](tool-backlog.md), and the repo-local [tool improvement workflow](../skills/tool-improvement/SKILL.md).

For presentation flexibility and bounded catalog-wide improvement, follow the [tool development guide](tool-development.md) and [continuous improvement checklist](tool-development-initiative-checklist.md). Classification does not mandate a visual shell; verify the context-specific layout without redesigning every registered tool at once.
