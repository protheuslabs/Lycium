# Library Maturation Status - 2026-12-13

## UI verification checkpoint

- Discover and publication detail browser tests passed at 1920, 1440, 1024, 768 and 390 px in light and dark themes.
- Catalog grid/list, My Library and subject screenshots are captured by `e2e/library-catalog-visual.spec.ts` at 1440 and 390 px in both themes; overflow checks passed.
- The PDF browser workflow covers text selection, navigation, zoom, fullscreen, and continuous, single-page and spread layouts.
- Native PDF outlines are resolved through PDF.js; catalog contents remain the fallback. Personal highlights and notes have a searchable cross-publication view.
- Production read-only query found three registered covers. Their URLs returned image responses; this is not evidence of cover coverage for the remaining catalog. Cover attribution is exposed on the detail page.
- The web production build and TypeScript checks passed locally. This does not establish deployment or full production reader acceptance.

This is a measured checkpoint for the Library maturation pass. Counts below describe the hosted collection, not local fixtures or candidate manifests.

## Hosted baseline

| Measure | Current observed value | Interpretation |
| --- | ---: | --- |
| Published publications | 63 | Catalog records available in production. |
| Published editions | 68 | Edition records; publication count must not be inferred from this. |
| Assets | 83 | Includes original documents and other assets. |
| Registered publication covers | 2 | Authentic cover coverage is a major visible gap. |
| Indexed passages | 18,722 | Passage volume is not the same as publication coverage. |
| Publications represented in the passage index | 3 | Full-text search coverage remains sparse. |
| Federated external documents | 39 | These are source-hosted, not Lycium-managed files. |
| Direct full-file PDF.js assets | 18 | Browser-readable without range support. |
| Range-enabled PDF.js assets | 1 | Range support is a separate capability. |
| Managed storage | Approximately 42.6 MB | Recheck projected aggregate use before any upload. |

The counts above are from the latest available hosted audit; refresh them before production imports because publication and asset records can change independently.

## Work completed in this pass

- Catalog search now presents one consolidated result surface instead of duplicating publication results in a second catalog grid. Browser inspection covered desktop and a 390 px viewport using the available local fixture catalog; it does not prove hosted-catalog behavior.
- Cover-only imports now require cover-specific rights evidence, including an HTTPS evidence source, rather than relying on publication-level license evidence alone. A regression case verifies that publication-level evidence cannot authorize a cover write.
- Prose Fiction's exact production PDF was independently extracted with PDF.js for an indexing review. The report records excluded blank, diagram-only, and malformed backmatter pages; no resulting index was promoted to production.
- EPUB renderer reuse candidates were reviewed and recorded separately from adoption. No new EPUB dependency was added.

## Current priority order

1. Resolve and publish the already-prepared rights-cleared batch through the approved production importer; confirm public availability and reader rendering after import.
2. Acquire authentic, edition-matched cover assets with cover-specific rights provenance. Start with records whose exact cover source and rights are already established; verify storage projection before uploading.
3. Increase the number of publications with quality-reviewed extracted text. Promote one publication at a time only after page coverage, text integrity, source-page mapping, and extraction diagnostics pass review.
4. Complete the bookstore catalog experience: curated shelves based on real metadata, compact academic list view, usable subject filters, reading-availability actions, and dedicated shareable publication pages.
5. Mature the Reader through acceptance-tested navigation, search-in-document, outlines/thumbnails, page sharing, stable annotations, and responsive behavior. Keep PDF.js and the original PDF authoritative.
6. Reconcile acquisition yield using newly published records, not discovered candidates. Expand provider throughput only where exact-edition rights, original files, and a viable delivery path can be demonstrated.
7. Evaluate EPUB after the PDF and catalog P0 paths are reliable; pin any candidate code and audit dependency licensing/security before adoption.

## Evidence boundaries

- Catalog counts, edition counts, asset counts, cover counts, and indexed-publication counts are independent metrics.
- A candidate, local PDF, prepared manifest, or successful extraction is not a production publication.
- A source URL is not evidence that Lycium hosts the document or that the browser can render it.
- A publication license does not automatically cover its cover art or third-party contents.
- Passage totals do not establish search coverage across the catalog.
- A local browser inspection with fixture data is not production acceptance.

## Remaining acceptance evidence

- Current hosted inventory and storage, rechecked immediately before import.
- Approved import execution and idempotency result.
- Actual hosted rendering, page navigation, attribution, and persistence for each imported publication.
- Authentic cover count and rights provenance after cover enrichment.
- Indexed-publication count, extraction coverage, and search result accuracy after each indexing batch.
- Desktop, tablet, and mobile browser evidence for Discover, All Publications, list view, search, detail, My Library, and Reader.
- Provider-level new-acquisition yield and storage deltas.
