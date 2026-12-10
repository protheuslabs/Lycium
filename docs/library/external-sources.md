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

## 4. Live Endpoint Verification Log (2026-12-09)

- `https://assets.openstax.org/oscms-prodcms/media/documents/CalculusVolume1-OP_s2c2Z5d.pdf` — `HTTP/2 403` (`content-type: application/xml`). Outdated/restricted direct asset key; requires resolving current OpenStax CMS asset URLs.
- `https://library.oapen.org/bitstream/handle/20.500.12657/30789/642886.pdf` — `HTTP/2 403` (`content-type: text/html`). Blocked by upstream bot/access protection on direct `HEAD` probe.
- **Status at that time:** External streaming remained **unverified** in production until a live CORS + `Accept-Ranges: bytes` PDF endpoint was confirmed and imported into Supabase `library_assets.external_url`. The follow-up PoC is recorded below.

## 5. Verified External Range Delivery Endpoints (2026-12-10)

| Source | URL | Status | Content-Type | Size | Range / CORS | Classification |
| --- | --- | --- | --- | --- | --- | --- |
| **Wikimedia Commons** | `https://upload.wikimedia.org/wikipedia/commons/a/a3/Jim_Hefferon_-_Linear_Algebra_%284th_Edition%29.pdf` | `206` | `application/pdf` | 7,626,685 B | valid `bytes 0-1023/7626685`, CORS `*`, `Content-Range` exposed | **Observed partial response** |
| **GitHub Raw** | `https://raw.githubusercontent.com/siefkenj/IBLLinearAlgebra/046a11a794e7555b0b3a70c89c8a0b39a50b28fa/dist/linearalgebra-book.pdf` | `206` | `application/octet-stream` | 2,165,856 B | valid `bytes 0-1023/2165856`, CORS `*`, `Content-Range` not exposed | **Observed partial response; browser rendering unverified** |

## 6. Hosted External PDF Proof of Concept (2026-12-10)

### Corrected ingestion verification

The importer now maps `license` as structured JSONB, uses `original-document`, preserves the existing source/publication/edition/asset identifiers, writes provenance and import reports, and validates every REST response. Imports remain drafts until all records and read-backs succeed; publication happens last. Retries upsert the same IDs, and failures report recoverable draft state instead of success.

The verifier distinguishes an advertised `Accept-Ranges` value from an observed successful `206`; validates the exact `Content-Range` against requested and received bytes; checks CORS exposure; follows only bounded, revalidated HTTPS redirects; retries with provider cooldown/backoff; and reads only the bounded probe before canceling the body. A `200` response that ignores `Range` is not eligible for PDF import. Endpoint checks do not claim browser rendering success.

Live production verification found both existing records under their stable IDs, so no duplicate publications were created. Both remain published with their current editions and JSONB licenses. The asset rows have null `storage_bucket` and `storage_path`, confirming that no PDF binaries are stored in Supabase. The deployed Library reader was opened for each record and visibly rendered page 1: Siefken reported 284 pages and Hefferon 525. Their production import reports and asset provenance now distinguish this browser-render verification from the bounded endpoint probes.

The Siefken edition is updated to 284 pages. Its official site points to the GitHub Raw PDF; the mutable `master` URL is replaced by the commit-pinned URL below. The commit-pinned URL and Wikimedia URL both returned a verified 1 KiB partial response from probes using the deployed Lycium origin. Siefken's response does not expose `Content-Range` to browser JavaScript, so PDF.js rendering remains explicitly unverified.

Automated regression coverage passes for partial responses, ignored ranges, malformed ranges, CORS, invalid PDF data, redirects/timeouts, database failures, schema shape, recovery, idempotency, and accurate status reporting. The Open Textbook Library provider adapter produced a reproducible first-100 candidate artifact; that batch had zero import-eligible titles. A second sample (pages 50-59) also had zero, and the newest populated sample (pages 184-193) did not list direct PDFs. The findings and exact gates are in `docs/library/open-textbook-library-provider.md`; do not pad the collection with titles that cannot render or whose licensing is unclear.

### Source and license review

- **Hefferon, Linear Algebra (Fourth Edition):** The exact Commons file page identifies Jim Hefferon, the fourth edition, 525 pages, 7,626,685 bytes, and licenses the file under CC BY 3.0 US and GFDL 1.2 or later. Because this configuration points at the Commons-hosted copy, the catalog license uses the Commons file's CC BY 3.0 US terms; attribution retains the additional GFDL notice. ([Commons file record](https://commons.wikimedia.org/wiki/File:Jim_Hefferon_-_Linear_Algebra_(4th_Edition).pdf); [Hefferon's edition page](https://hefferon.net/linearalgebra/)).
- **Siefken, Linear Algebra for Inquiry-Based Learning:** The author's book page identifies the PDF and CC BY-SA 4.0 terms. The front matter describes the 2024 copyright and says embedded third-party content may retain its own terms. The catalog attribution carries this exception forward. The external PDF is served from GitHub's mutable `master` branch; pin a commit or stable release before treating this as a durable source. ([Author's book page](https://siefkenj.github.io/IBLLinearAlgebra/); [front matter](https://siefkenj.github.io/IBLLinearAlgebra/assets/textbook/frontmatter-4.html)).
- Direct metadata configs: `scripts/library/source-configs/hefferon-linear-algebra-4e-external.json` and `scripts/library/source-configs/siefken-ibl-linear-algebra-external.json`. Idempotent payload: `scripts/library/source-configs/external-poc-import-payload.json`.

### Schema and import

- Checked repository-root `.env.supabase.local` and `apps/lycium-web/.env*`; no local Supabase import credentials were available. No key was requested, emitted, committed, or placed in frontend configuration. The metadata-only payload was executed through the connected Supabase integration against the established Lycium project.
- Schema review found that `library_assets.external_url` existed, but the public-asset check constraint and RLS policy only admitted assets in `library-public` storage. Added migrations `20261210000100_library_public_external_asset_delivery.sql` and `20261210000101_library_public_external_asset_read.sql`: published external assets are publicly readable only when their URL is HTTPS and storage bucket/path are null. Existing publication/edition status checks remain in force. External URLs are delivery metadata, not access control.
- Imported/upserted two publications, two editions, two public PDF assets, and four source records using stable IDs; both editions were promoted as current. No PDF binaries were uploaded. Repeated the same payload: counts remained 2 publications, 2 editions, 2 assets, and 4 source records, with both editions current.
- Storage was unchanged by both imports: 6 objects, 42,589,601 total bytes; 1 PDF object, 42,160,930 bytes. Thus the POC consumed no additional PDF storage.

### Production browser verification

- Production Library (`https://protheuslabs.github.io/Lycium/library/`) lists both additions as **Original PDF** and shows five total titles. The published asset query returns the external records.
- Opened the Siefken record in the production reader. PDF.js rendered page 1 and exposed 284 pages; the page text and vector diagrams were visible. Changed the page number to 12, bookmarked page 12, returned to the catalog, and reopened from Continue Reading. It restored page 12 and the bookmark remained present. The Hefferon record was also opened in Original PDF mode in production; its PDF.js view rendered page 1 of 525 with extracted text.
- Independent external endpoint probes verified `Range: bytes=0-1023` received `206 Partial Content` and the expected `Content-Range` totals for both sources (table above). The production page loaded the external PDFs directly through PDF.js; no Lycium storage URL was used for those documents. The interactive DevTools session did not yield a reliable per-request production transferred-byte total or capture of the browser's exact `Range` header. Therefore production-browser range-header details and actual transferred byte totals remain **unverified**; the provider range probes are verified.
- Progress and bookmarks are saved in this browser's Library state (the UI labels the history “Saved on this browser”); cross-device persistence was not tested. Reopen restored the tested Siefken PDF position.

### Implementation notes and limitations

- Updated the asset URL resolver so a valid external HTTPS URL is returned directly and not rewritten as a Supabase Storage path; added a repository test for external URL and byte-size mapping. This client code change is in the workspace and must be included in the deployed build for the behavior to remain available after the next app deployment.
- This is a POC with third-party availability, bandwidth, and CORS subject to change. Commons supports byte ranges and CORS for the tested file. GitHub Raw currently supports ranges and CORS but its `master` URL is mutable. Reverify both endpoints before relying on them operationally.

## Full-file external delivery and licensing review (2026-12-10)

External delivery is not synonymous with range support. A browser-readable ordinary GET (`200`, valid PDF signature, and compatible CORS) is sufficient to classify a source as technically eligible for `external_full`; Lycium does not store or proxy the file. Missing `Access-Control-Expose-Headers` may prevent JavaScript from observing `Content-Range` without preventing ordinary CORS retrieval. Missing `Access-Control-Allow-Origin` is a different, blocking condition for PDF.js cross-origin fetches.

PDF.js checks whether `Content-Length`, `Accept-Ranges: bytes`, and compatible encoding are visible before enabling HTTP range loading. If the required capability headers are hidden, PDF.js falls back to a full fetch. The existing Lycium viewer leaves `disableRange` unset (default false), so this fallback is automatic. An explicit per-source `disableRange: true` can document/force a full-file policy, but cannot fix CORS. Keep technical delivery, license clearance, and actual PDF.js rendering separately recorded.

Do not apply a blanket license to all OpenStax titles. Current OpenStax help/FAQ pages describe the library as CC BY-NC-SA, while some older title-specific PDF pages state CC BY 4.0. Verify the exact edition, the file's own license notice, and current provider policy before marking an asset license-cleared. The current measured provider results and OTL resolver findings are in [provider compatibility matrix](provider-compatibility-matrix.md).
