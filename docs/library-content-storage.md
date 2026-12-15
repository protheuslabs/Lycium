# Library artifact and content storage

The original publication artifact is the canonical reading source. A publication can be registered and read from its metadata, rights record, and Lycium-controlled storage object alone. It does not need extracted text, figures, equations, or reconstructed content blocks.

## Artifact registration

- `library_publications` identifies the work; `library_editions` identifies the publication edition and rights context.
- `library_assets` records original-document storage references, media type, byte size, SHA-256, license, attribution, and source provenance.
- Redistribution-cleared originals are stored in the public `library-public` bucket and are the default reader mode. Restricted originals may be retained privately only when retention is permitted; private object URLs are never returned to public readers.
- The reader uses the existing PDF.js viewer for PDFs. The original file is independently available through Lycium storage, regardless of extraction status.
- Publisher URLs are retained for attribution and provenance. They are not dependencies for runtime reading.

## Optional enrichment

Text extraction, page mappings, table-of-contents structure, passages, search indexes, figures, and normalized blocks are independent enrichment records. An enrichment can be retried, replaced, or absent without removing or disabling the original publication.

Search results and agent retrieval use available indexed passages and cite their stable passage/page references. If a passage-to-page mapping is unavailable, a citation should point to the closest verified section or artifact location and identify that limitation rather than inventing precision. Within an opened PDF, the Reader also performs transient local page-text search through PDF.js; it does not persist those extracted strings or imply that the publication has been added to the shared passage index.

## Repository and ingestion boundaries

- `scripts/library/prepare_openstax_original.py` prepares an artifact-first OpenStax record. Extraction is optional (`--enrich`) and never gates artifact registration.
- `scripts/library/import_to_supabase.mjs` validates licenses, hashes, and database references, then writes publication metadata and Storage artifacts. It accepts an artifact-only edition without reconstructed sections or passages.
- `scripts/library/import_epub.py`, `scripts/library/import_louis_pdf.py`, and `scripts/library/library_ingest.py` remain available for structured extraction workflows. They enrich the catalog; they are not prerequisites for an original-document edition.
- Supabase is the deployed Library source of truth. The static JSON repository remains available for local development, deterministic tests, and offline/static deployments.
- `LibraryRepository` provides publication metadata, editions, assets, search, passages, and citations independently of reader components, so course generators and agents can retrieve data without scraping the UI.

## Current catalog notes

OpenStax Chemistry (2015) is the artifact-first example. Its complete 1,393-page PDF is stored in Supabase Storage under the verified CC BY 4.0 source license; title, provenance, rights, and storage metadata are sufficient to open it. Its 204 table-of-contents nodes and page passages are optional navigation/search enrichment.

The static files for the LOUIS General Chemistry and MacEwan Open Textbook Authoring Guide remain available. They preserve the static repository, ingestion, and historical citation workflows. LOUIS's original PDF is not publicly redistributed because of embedded third-party asset exceptions. The MacEwan EPUB's normalized edition remains available; its source figures are omitted unless individually cleared.

The seven static extraction revisions across the two earlier publications are retained for historical citations, static-mode development, and reproducible ingestion. They are not prerequisites for the hosted original-PDF reader.

## Rights and verification

Record rights at the artifact level before publishing an original file. Review embedded assets and marks separately where a source license requires it. Keep acquisition artifacts outside the application repository unless redistribution rights and security review permit checking them in.

For the artifact-first intake and deployed-reader verification workflows, see [`library/original-artifact-workflow.md`](./library/original-artifact-workflow.md). For Supabase setup, permissions, and tests, see [`supabase-library.md`](./supabase-library.md).
