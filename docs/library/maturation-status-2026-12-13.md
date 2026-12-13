# Library Maturation Checkpoint — 2026-12-13

## Verified production baseline

Read-only counts from the Lycium production Supabase project:

| Measure | Observed |
| --- | ---: |
| Published publications | 63 |
| Published editions | 68 |
| Published assets | 81 |
| Registered cover assets | 0 |
| Publications with published indexed passages | 3 |
| Published passages | 18,722 |
| Published managed-asset metadata size | 43,875,614 bytes (about 41.8 MiB) |

These are separate measures: catalog publication does not imply managed hosting, browser rendering, cover availability, or full-text indexing.

## Deployment and browser observations

- GitHub Pages is configured to deploy from the `main` workflow.
- The latest observed Pages run succeeded for `f08938cf`.
- The deployed `/Lycium/library/` route rendered the 63-title catalog and local Continue Reading history.
- The current catalog uses generated typographic fallback covers throughout because no publication cover assets are registered.
- Subject navigation exposes dozens of flat chips; this checkpoint changes that control to grouped academic subject options while preserving the original publication subjects.
- Search previously showed query results alongside the unfiltered catalog grid. The lower grid is now hidden while a query is active.
- Continue Reading now uses the registered edition cover asset when present, with its existing icon fallback otherwise.
- Copy now distinguishes Lycium reading from source-hosted reading and no longer claims all books are locally stored.

## Validation

- Library unit tests: 7 files, 29 tests passed.
- Next.js production build: passed, including TypeScript and all 243 static pages.
- Existing bundler warnings remain for dynamic dependency resolution in Kokoro and DuckDB; this Library change did not add dependencies.
- The isolated local dev preview rendered the two-publication local fixture and grouped subject selector. A subsequent fresh-tab reload showed `Unexpected end of JSON input` during the app's local data path; this was not reproduced in the production browser session and is not attributed to the catalog JSX. Investigate before treating local browser acceptance as complete.

## Open-source implementation review

- **PDF.js** remains the right implementation for the current fixed-layout PDF reader. The repository already uses `pdfjs-dist` and records it as Apache-2.0 in `docs/shared-primitives.md`; the upstream Mozilla license confirms Apache License 2.0. No replacement renderer or new PDF stack is justified.
- **Zotero Reader** is a valuable interaction reference for research workflows, but its upstream `reader/package.json` declares AGPL-3.0. Do not copy or embed its implementation without a deliberate copyleft and distribution review; adapt interaction patterns instead.
- **Readium Web** is a potential EPUB implementation candidate under BSD-3-Clause, but its upstream README describes the web repository as work in progress. Keep it in evaluation; do not block catalog/PDF improvements on adopting it.
- No new rendering or document-processing dependency was added in this pass.

## Acquisition branch reconciliation

- Current `main` at audit time: `f08938cf`.
- PR #14 (`codex/library-acquisition-resolution`) remains draft. Its checks fail `code-size` and `web-and-contracts`; API, source-index, workers, and prefix checks pass.
- The acquisition branch contains substantial queue reports and scripts. This checkpoint does not reapply or merge that branch and does not count candidates or local files as new production publications.
- Production remains at 63 publications; no import was executed in this pass.

## Remaining product work

1. Acquire edition-correct authentic covers from authorized publisher artwork or appropriate source-document cover pages, validate image rights separately, and register lightweight edition-specific assets.
2. Complete a Discover experience with useful nonempty shelves, an explicit All Publications destination, and compact desktop/mobile navigation; do not fabricate recommendations or popularity.
3. Improve publication detail pages, list view metadata, and real availability actions.
4. Resolve the local dev JSON-loading error and complete desktop, tablet, and mobile browser acceptance after that fix.
5. Reconcile the three prepared acquisitions against current exact-edition evidence and execute only through the established authorized, idempotent import workflow.
6. Increase full-text coverage beyond 3 indexed publications, retaining extraction quality and source-page provenance.
7. Continue Reader navigation/search/annotation improvements and evaluate EPUB only after the PDF experience and P0 catalog work are stable.
8. Complete the requested open-source implementation review and register adopted cross-tool primitives only where there are real consumers.
