# Library development metadata

The Library is tracked as a `flagship-application` subsystem, independently of `TOOL_REGISTRY`. Keep its product-level references and functional capability matrix here, and its persistent evaluator snapshots/findings in `docs/library/quality/library.json`.

## Recurring improvement workflow

1. Read this metadata, the quality profile, relevant implementation paths, existing tests, and architectural records under `docs/library*`.
2. Check reference coverage by functional area. Use the references below first; research one or two additional products only when the proposed change has a genuine coverage gap. Distinguish first-hand product inspection from vendor documentation and do not copy product assets or code.
3. Select at most one or two bounded improvements for the Library per cycle. Prefer evidence-backed fixes to current workflows and keep fixes independent of unresolved product decisions.
4. Verify affected workflows and responsive/accessibility behavior in a real browser where available. Run focused tests and typecheck. Report exact verification limits.
5. The evaluator updates quality scores and findings. Development agents may resolve, defer, or reject findings with evidence, but may not edit evaluator scores or promote Library release visibility. Promotion requires human review.

## Functional areas

Use stable capability IDs in the matrix and quality findings. Status values: `implemented`, `partial`, `missing`, `improve`, `research`, `not applicable`, or `intentionally excluded`.

| Capability ID | Area | Current implementation evidence | Initial assessment |
| --- | --- | --- | --- |
| `catalog-discovery` | Catalog and discovery | `LibraryCatalogView.tsx`: Discover/My Library/Bookmarks, subject filters, grid/list, sort modes, recent shelf, favorites, book info | Implemented; assess catalog scan hierarchy and behavior as collection scales |
| `artifact-reader` | PDF and textbook reader | `LibraryPdfViewer.tsx` PDF.js source renderer; normalized blocks; reading preferences; reader sidebar | Implemented; measure long-document memory and verify keyboard/error recovery |
| `search` | Library and document search | `LibraryRepository.searchLibrary/searchPublication`; debounced dual-scope search, result modes, pagination, PDF destinations | Implemented; validate ranking and hosted-index latency; narrow-screen in-book search fixed in this batch |
| `organization` | Personal library organization | `libraryPersonalStore.ts`: browser-local favorites, recent reading history, Discover/My Library shelf | Partial; cloud/account sync and user-defined collections/tags need product decisions |
| `progress-bookmarks` | Reading progress and bookmarks | Browser-local progress; named section/page bookmarks, bookmark manager and catalog tab | Implemented locally; cross-device sync and data portability remain open |
| `annotations` | Highlighting and notes | `libraryAnnotations.ts` and `LibraryAnnotationsPanel.tsx`: quote, note, color, navigate, notebook/flashcard copy | Implemented as local sidecar records; assess stable anchoring, export, and recovery across source updates |
| `audio` | Audio/read aloud | `LibraryAudioPlayer.tsx`: selected text or section via SpeechSynthesis, playback speed, stop/close | Partial; browser voice quality/availability varies and playback does not visibly follow text |
| `course-integration` | Courses and reading assignments | Embed config supports full/position/excerpt, publication/edition, section/page bounds, progress and completion callbacks | Implemented for bounded reading embeds; verify course completion semantics separately from mastery |
| `content-pipeline` | Storage, import, provenance | `libraryRepository.ts`, Supabase adapter, artifact-first workflows, storage/import docs | Implemented; preserve artifact-first ingestion, rights/provenance, and independently retryable enrichment |

## Prioritized improvement backlog

1. **P1 — Mobile document search (implemented in this opening batch):** restore access to the existing in-book search control below 480px without taking permanent toolbar space.
2. **P1 — Search quality and reliability:** verify hosted search scope, ranking, stable page/section destinations, pagination behavior, and retry/empty states with representative catalog queries.
3. **P1 — Reader performance/accessibility:** measure initial and long-document render cost; review keyboard/text-layer navigation, page status announcements, focus order, and failure recovery.
4. **P2 — Annotation resilience and portability:** test quote/page anchors when changing sections or editions, storage failure behavior, and clear export/backup paths. Keep annotations as sidecar data; do not mutate original PDF assets.
5. **P2 — Read-aloud continuity:** review actual browser voice availability, selection-vs-section behavior, pause/resume semantics, and text-following feedback; do not select a new TTS provider/model without a decision.
6. **Decision-gated:** account sync for favorites, bookmarks, reading progress, and annotations; user-defined collections/tags; and whether notes/reading state sync between course assignments and the personal Library.
7. **Continuous:** validate assignment progress/completion semantics and import/provenance boundaries against current course/artifact workflows; do not alter license or source-record policies for UI convenience.

## Competitive reference review — 2026-12-10

These are documented product capabilities and interaction patterns from official help/manual sources. This is not a claim of hands-on testing of each external app. Validate a particular live interaction before making precise visual comparisons.

### Google Play Books — competitive benchmark

- [Upload PDF and EPUB files](https://support.google.com/googleplay/answer/11012086): user-controlled upload, library access across signed-in devices, and bookmarks/highlights/notes on uploaded material.
- Opportunity: connect reading state to a learner identity only after defining sync/privacy semantics; preserve the existing local-first convenience meanwhile.

### Kindle — competitive benchmark

- [Kindle for Web](https://read.amazon.com/landing): device-spanning access, reader customization, in-book search, and retrieval of notes/highlights.
- Opportunity: maintain a predictable way back to the reader’s annotations and last position; avoid implying cloud sync where Lycium currently stores progress only in the browser.

### Apple Books — visual/workflow reference

- [Read books and PDFs](https://support.apple.com/guide/iphone/read-books-iphc1af7c57/27/ios): reading position is saved automatically; users can create explicit bookmarks, use collections, search within a book, and customize reading layout.
- [Annotate books](https://support.apple.com/en-bh/guide/iphone/iph17bf340c1/ios): text selection exposes highlight/note actions; a consolidated bookmarks/highlights view returns to source locations.
- Opportunity: keep core reader actions contextual and returnable rather than scattering them across navigation.

### Adobe Acrobat — technical/interaction benchmark

- [Acrobat mobile overview](https://helpx.adobe.com/acrobat/mobile/get-started/overview.html): continuous/single-page layouts, mobile reading, organization, and read-aloud.
- [Liquid Mode](https://helpx.adobe.com/acrobat/mobile/view-manage-files/liquid-mode.html): responsive reflow and separate text settings while retaining the original PDF as the source artifact.
- Opportunity: keep a fidelity-preserving original mode and treat any reflow/normalized experience as a separate view, never as a replacement for the source.

### Zotero — research workflow benchmark

- [PDF reader](https://www.zotero.org/support/pdf_reader): contextual selection, annotation-to-note workflows, location links, and reader navigation.
- [Full-text search](https://www.zotero.org/support/searching): indexed document search, quick vs advanced scope, saved searches, and explicit indexing limits/status.
- Opportunity: maintain stable source locations and disclose what is indexed; annotations should be independently stored/derived rather than rewriting a canonical source PDF.

### Calibre — functional/technical benchmark

- [E-book viewer](https://manual.calibre-ebook.com/en/viewer.html): flow/paged modes, keyboard navigation, persistent place, explicit bookmarks, location navigation, and reader profiles.
- [Highlights and notes](https://manual.calibre-ebook.com/viewer.html): contextual selection, annotation panel, and library-wide annotation browsing.
- [Catalog search](https://manual.calibre-ebook.com/gui.html): full-text indexing, tag browsing, and reusable saved searches.
- Opportunity: accessible keyboard routes and durable, copyable locations can serve both learners and citation workflows.

### Speechify — audio workflow benchmark

- [Product capabilities](https://speechify.com/): text highlighting synced to narration, playback speed, multiple document formats, voice/language selection, and scan-to-listen are documented.
- Opportunity: if audio integration is approved later, preserve text-following synchronization and playback controls as acceptance criteria; this reference does not decide whether Lycium should embed Speech Studio or add a dedicated Library player.

## Unresolved product decisions

- Whether user collections, saved-for-later titles, or tags belong in the Library and whether they should sync across devices.
- Whether highlights/notes are Library-owned, stored as sidecar records, exportable, or delegated to an external PDF workflow. The canonical source artifact must remain unchanged.
- Whether the Library embeds the existing Speech Studio service, uses browser speech, or supports both; voice/model, offline behavior, and audio-progress semantics remain open.
- Whether annotation or reading state in a course assignment is personal learner data, course evidence, or both; define completion separately from mastery.
- Which imported/derived formats become first-class beyond the existing PDF and structured edition paths. Preserve source rights and provenance for each asset.
