# Supabase V1: Library data and Academic Directory foundation

Lycium's Library is a first-party content repository. Original, redistribution-cleared publication files are the canonical reading sources and are served from Lycium-controlled Supabase Storage. A publication can be registered and read using metadata, rights, and an artifact reference alone. Extraction, search indexes, and reconstructed blocks are optional enrichment and cannot gate original-document access. Publisher URLs are provenance, not rendering dependencies.

## Architecture

```mermaid
erDiagram
  SOURCE_RECORDS ||--o{ LIBRARY_PUBLICATIONS : sources
  SOURCE_RECORDS ||--o{ LIBRARY_EDITIONS : sources
  LIBRARY_PUBLICATIONS ||--o{ LIBRARY_EDITIONS : has
  LIBRARY_EDITIONS ||--o{ LIBRARY_CONTENT_NODES : organizes
  LIBRARY_CONTENT_NODES ||--o{ LIBRARY_CONTENT_NODES : contains
  LIBRARY_CONTENT_NODES ||--o{ LIBRARY_PASSAGES : indexes
  LIBRARY_EDITIONS ||--o{ LIBRARY_ASSETS : stores
  LIBRARY_CONTENT_NODES ||--o{ LIBRARY_ASSETS : illustrates
  ACADEMIC_INSTITUTIONS ||--o{ ACADEMIC_CAMPUSES : has
  ACADEMIC_INSTITUTIONS ||--o{ ACADEMIC_DEPARTMENTS : has
  ACADEMIC_INSTITUTIONS ||--o{ ACADEMIC_CATALOGS : publishes
  ACADEMIC_CATALOGS ||--o{ ACADEMIC_CATALOG_COURSES : lists
```

`library_publications` identifies a work, `library_editions` preserves a source revision and extraction revision, `library_content_nodes` stores the hierarchy and normalized blocks, and `library_passages` supports indexed search and stable citations. `source_records` keeps acquisition provenance and original artifact names/hashes separate; raw source records are service-only, while approved source attribution is copied onto the public publication, edition, node and passage records. Storage object paths are content-addressed by SHA-256. Publicly cleared assets use `library-public`; original acquisition/source artifacts use the private `library-private` bucket. A private asset is never emitted as a public storage URL.

The Academic Directory tables describe institutions, campuses, departments, disciplines and source catalogs. A catalog course is deliberately not a Lycium-authored course. This migration adds no speculative course enrollment or relationship graph.

```mermaid
flowchart LR
  A[Original artifact + metadata + license] --> I[Validated idempotent importer]
  E[Optional extraction and search enrichment] --> I
  I --> DB[(Supabase Postgres)]
  I --> PUB[Public Storage: cleared original files and assets]
  I --> PRIV[Private Storage: restricted source artifacts]
  DB --> R[LibraryRepository]
  PUB --> R
  R --> UI[Original PDF reader, optional normalized reader, and search]
  ST[Static JSON compatibility repository] --> R
```

## Local setup

The Supabase CLI is pinned in the repository root to `3.5.0`; use the repository's pinned pnpm through Corepack. Local Supabase requires Docker Engine/Desktop running.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm supabase:start
corepack pnpm supabase:status
corepack pnpm supabase:reset
corepack pnpm supabase:types
corepack pnpm supabase:test:db
```

`supabase:reset` is destructive to the local Supabase database only: it rebuilds the local database from checked-in migrations and seed files. It does not target a hosted project. The seed contains only shared subject/discipline values; publication imports remain a separately reviewed operation.

When local Supabase starts, its status output provides a local project URL and keys. To exercise Library ingestion, set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the invoking shell to those local values, then run:

```sh
corepack pnpm library:import:dry-run
corepack pnpm library:import
```

The dry run is read-only and validates publication/edition identity, rights, artifact hashes, and any supplied enrichment references. `--apply` uploads artifacts and idempotently upserts rows by stable ID; rerunning it is safe. Artifact-only editions do not require content nodes, passages, figures, or normalized sections. Enrichment can be supplied independently. Edition promotion runs through a database function after the original artifact has been verified. An interrupted import therefore leaves the last successfully promoted edition selected. Because object storage and Postgres do not share a transaction, a failed run may leave newly uploaded, unreferenced objects; rerunning completes the import. The importer does not download anything from source URLs.

Public assets are accepted only with recognizable redistribution-compatible licenses and attribution. Unclear or restricted content is omitted from the public record set or stored only in the private bucket, with a warning. Original PDFs are published only when an edition explicitly opts into `originalDocumentRedistributable`. Verify the relevant rights before changing that flag.

## Reader data source

The deployed Library uses Supabase. Static JSON remains a compatibility repository for local development, deterministic tests, and deployments without Supabase; it can be selected with `NEXT_PUBLIC_LYCIUM_LIBRARY_SOURCE=static`.

For a deployed Supabase-backed Library, configure the public build variables:

```dotenv
NEXT_PUBLIC_LYCIUM_LIBRARY_SOURCE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The GitHub Pages workflow passes those variables through; set the matching GitHub Actions repository variables to enable the live repository. With no source variable configured the build stays static. If Supabase mode is selected but URL/key are missing or the API fails, the Library reports the failure; it does not silently fall back to stale static data.

Only a publishable key belongs in `NEXT_PUBLIC_*`. All exposed tables have row-level security and read-only grants for `anon`/`authenticated`. There are no anonymous write policies. `search_library` is a `SECURITY INVOKER` function, uses the same row permissions, and has bounded query/pagination inputs. The browser repository calls the Supabase Data API directly with `fetch`, avoiding a second data-access implementation and keeping its runtime dependency surface small.

## Hosted deployment (explicit operator step)

The repository does not store or hardcode a hosted project link. For an authorized hosted project:

1. Confirm its project reference and database environment.
2. Set `SUPABASE_ACCESS_TOKEN` and run `corepack pnpm exec supabase link --project-ref <confirmed-ref>`.
3. Inspect `corepack pnpm exec supabase migration list --remote` and the proposed migration state.
4. Apply the migration only after confirming the target: `corepack pnpm supabase:push`.
5. Set the public Pages variables and deploy; keep the secret key exclusively in a protected local/CI secret for ingestion.
6. Verify `corepack pnpm supabase:connectivity` and the deployed Library search/reader.

This project intentionally does not link to or mutate a hosted database as part of ordinary local development.

## Search and citation behavior

Postgres stores weighted English and simple-language `tsvector` indexes for publication metadata, headings and passage text with GIN indexes. Search defaults to the current published edition; an explicitly selected edition can resolve a historical citation. Passages retain source page, source URL, attribution and license. Assets retain their source node, page-independent caption, attribution, license, hash and provenance.

The static repository and Supabase repository satisfy the same `LibraryRepository` contract. The repository exposes original-document assets even when an edition has no passages or structured blocks. When enrichment exists, search defaults to the current published edition and citations carry stable passage/page references. Passage bodies remain lazy-loaded; clients do not need to scrape reader markup. Original PDF reading does not depend on the normalized reader.

## Academic Directory boundary

The migration creates the initial source-aware relational foundation and published-only read policies. Institution catalogs and catalog course records are independently identifiable and are not coupled to Lycium's course documents. No directory UI, institution acquisition pipeline, Supabase Auth flow or course relationships are included in this V1.

## Tests and deployment checks

```sh
corepack pnpm test:library:supabase-import
corepack pnpm --filter @lycium/web test -- src/components/Library/supabaseLibraryRepository.test.ts
corepack pnpm --filter @lycium/web typecheck
corepack pnpm --filter @lycium/web build
corepack pnpm supabase:reset
corepack pnpm supabase:test:db
```

The importer test is independent of a Supabase server. The repository unit test stubs the Data API. The SQL test runs with the local Supabase database and verifies published-only reads, FTS, no draft leakage and no public writes. Production static export is the default build; a Supabase-backed Pages build needs only the public variables above.
