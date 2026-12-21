# Library search and indexing checkpoint — 2026-12-14

## Production indexing

Added page-level full-text extraction for the published edition `otl-794-bad-ideas-about-writing-pdf` (Bad Ideas About Writing): 361 searchable page passages across 382 PDF pages, 783,338 extracted characters, zero replacement characters, and source-page anchors. The original PDF was not uploaded; this added no managed document storage.

The PDF fingerprint matches the existing production document asset (`dd825e5e8975ff148908a5d4b6c04e8ef9425bc60e5e3a49a25b9d4a6bfd7a89`). Pages with fewer than 40 extracted characters were omitted. The PDF outline did not contain usable chapter structure, so the index uses page anchors rather than inventing a table of contents.

The exact PDF's front matter says CC BY 4.0 and identifies the cover image as public domain. The publisher's current landing page says CC BY-NC-ND 4.0. This unresolved edition/landing-page conflict is retained in passage license provenance and must not be treated as resolved legal guidance.

## Search performance fix

The deployed `search_library` RPC returned Postgres `57014` / statement timeout through PostgREST. Before the fix, a query for `writing knowledge transfer` took about 2.77 seconds with the privileged database role and timed out around 3.3 seconds in the public API path. The underlying indexed passage lookup was about 0.36 seconds.

The RPC now builds bounded candidate sets independently from the existing passage, content-node, and publication GIN search indexes, deduplicates by passage, then ranks and returns the requested page. The fixed search path remains `pg_catalog, public`; results are constrained to published publications, editions, and passages, and the RPC remains executable only by `anon` and `authenticated`. `SECURITY DEFINER` is used narrowly to avoid repeating correlated row-level security checks inside the ranked joins; the function owner is `postgres`, and the searched tables do not force row-level security. Do not remove the explicit public-status filters or broaden its execute grants.

After the change, the same query took about 0.35 seconds under `anon`, and the production page displayed 14 relevant passage results with page actions. This is a successful end-to-end test of the database search endpoint and existing deployed UI.

## Remaining presentation and Reader gaps

- Some deployed search snippets visibly expose partial `LYCIUM_HL_START` / `LYCIUM_HL_END` marker text when the UI truncates inside a match. The local `SearchSnippet` renderer now truncates plain text while maintaining marker state; deploy this web change before claiming the defect is fixed in production.
- Local Reader link copy now includes the current PDF page in the URL fragment for federated PDFs, so browser PDF viewers can navigate to the relevant page. The public hosted UI has not received this change yet.
- The deployed federated Reader still explains that embedded reading is unavailable and links to the source. This remains an external-read path, not a Lycium-hosted or internally rendered PDF.
- The current production catalog is still a flat, metadata-heavy grid; only two of 63 catalog records had registered cover assets at the time of the production audit. This checkpoint does not constitute the requested catalog redesign or authentic-cover pass.

## Validation

- `pnpm --filter @lycium/web exec vitest run src/components/Library/supabaseLibraryRepository.test.ts`: 8 passed.
- `pnpm --filter @lycium/web build`: passed; existing dynamic-dependency warnings from Kokoro and DuckDB remain.
- Production Supabase `search_library` was exercised as `anon` and completed in about 0.35 seconds.
- The production Library page was searched in a browser; it returned matching passages and page actions for the newly indexed edition.

## Next priorities

1. Deploy the local snippet truncation and federated page-fragment fixes through the normal review workflow.
2. Continue adding page-level indexes to selected accessible editions, recording extraction quality and per-edition rights evidence without blocking publication availability.
3. Pursue authentic, rights-checked cover assets and replace the flat catalog presentation with curated subject shelves and a true all-publications view.
4. Test passage search with common, title-only, node-title, no-match, and historical-edition queries at public-role latency.
