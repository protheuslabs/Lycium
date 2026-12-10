# Lycium Library — External HTTP Document Delivery & Source Research

## 1. Architecture Summary

`documentSourceResolver.ts` resolves each `LibraryEdition` to either:
- `managed`: Lycium-managed storage (`supabase:...` or `/library/...` via `libraryAssetUrl`).
- `external_http`: Authorized external `http://` / `https://` document URLs retrieved directly by the learner's browser via PDF.js (`rangeChunkSize: 65536`, `disableAutoFetch: true`), with graceful fallback to a direct external link when CORS or network restrictions block embedded rendering.

Metadata-only editions (`!hasNormalizedContent(edition)`) open directly in Original PDF mode without requiring normalized chapters, search indexes, or locally stored PDFs.

## 2. External Source Evaluation

| Provider | Metadata Availability | Direct PDF URLs | CORS / Range Requests | Licensing & Notes |
| --- | --- | --- | --- | --- |
| **DOAB** (doabooks.org) | OAI-PMH, ONIX, REST API | Links to publisher/OAPEN repositories | Depends on underlying repository | Open-access academic books; verify per-title CC license (CC BY vs. CC BY-NC-ND). |
| **OAPEN** (oapen.org) | OAI-PMH, DSpace REST API | Direct bitstream PDF URLs | Generally supports range requests; CORS varies by endpoint | Strongest candidate for open-access academic monographs; verify commercial-use per title. |
| **OpenStax** (openstax.org) | Public catalog & GitHub/CNX metadata | Direct CDN PDF URLs | CDN supports range requests; CORS headers vary | CC BY 4.0 textbooks; high stability and curriculum alignment. |
| **Project Gutenberg** (gutenberg.org) | RDF/OPDS catalog | Primarily EPUB/HTML/TXT (fewer PDFs) | Rate-limited for automated scraping; use official mirrors/feeds | Public domain in the US; respect automated access policies. |
| **Internet Archive** (archive.org) | Metadata JSON API | Direct PDF/EPUB URLs for public-domain items | Supports range requests; CORS varies by item/collection | Verify public domain / open license status; avoid controlled lending items. |

## 3. Future Extensibility

The `ResolvedDocumentSource` interface is designed to support:
- Large-scale external catalog imports (OAI-PMH / ONIX / OPDS metadata ingestion without binary uploads).
- Multiple document sources per edition (`alternativeUrls` failover).
- Automatic source health checks (`lastVerifiedAt` and HTTP `HEAD` probes).
- Local browser caching (Cache API / IndexedDB) and selective full-text indexing.
- On-demand promotion of external publications into managed, course-ready editions.
- Additional formats (EPUB) and authorized decentralized delivery.
