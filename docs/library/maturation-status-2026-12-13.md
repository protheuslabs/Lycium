# Library Maturation Checkpoint — 2026-12-13

## Verified production baseline

Read-only counts from the Lycium production Supabase project:

| Measure | Observed |
| --- | ---: |
| Published publications | 63 |
| Published editions | 68 |
| Published assets | 83 |
| Registered cover assets | 2 |
| Publications with linked covers | 2 of 63 |
| Static cover image bytes | 132,903 |
| Publications with published indexed passages | 3 |
| Published passages | 18,722 |
| Published managed-asset metadata size | 43,875,614 bytes (about 41.8 MiB) |

These are separate measures: catalog publication does not imply managed hosting, browser rendering, cover availability, or full-text indexing.

## Deployment and browser observations

- GitHub Pages is configured to deploy from the `main` workflow.
- The latest observed Pages run succeeded for `f08938cf`.
- The deployed `/Lycium/library/` route rendered the 63-title catalog and local Continue Reading history.
- Two publications now have authentic, edition-linked covers; the other 61 still need verified artwork or use the existing typographic fallback.
- The *Bad Ideas About Writing* cover is verified against the exact production PDF checksum and its public-domain cover notice. Its immutable URL rendered in Chrome; the Library route stayed on its loading skeleton in that same check, so tile rendering still needs verification.
- Subject navigation exposes dozens of flat chips; this checkpoint changes that control to grouped academic subject options while preserving the original publication subjects.
- Search previously showed query results alongside the unfiltered catalog grid. The lower grid is now hidden while a query is active.
- Continue Reading now uses the registered edition cover asset when present, with its existing icon fallback otherwise.
- Copy now distinguishes Lycium reading from source-hosted reading and no longer claims all books are locally stored.
- Production `search_library` returned HTTP 500 / SQLSTATE `57014` (statement timeout) for the deployed search query. A forward candidate-branch migration splits the cross-table search candidates; it has not been applied to production.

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

## Acquisition branch reconciliation and import readiness

- Current `main` at audit time: `f08938cf`.
- PR #14 (`codex/library-acquisition-resolution`, head `26effd4b`) remains draft. Its checks fail `code-size` and `web-and-contracts`; the latter reports nullable `active` errors in `ExamPrepLibrary.tsx`. It contains the main-only Rebus import workflow and acquisition batches; do not bypass it or duplicate its importer.
- PR #24 (`codex/library-maturation`, head `11997a31`) remains draft. It carries the catalog work, search migration candidate, tests, and authentic covers. Latest required checks were still pending at checkpoint time; no Pages deployment or migration application has been claimed.
- The existing Rebus Logic prepared manifest passes the importer dry-run: 1 publication, 1 edition, 1 content node, 0 passages, 1 asset, and 1 warning that no extracted page text/bookmark enrichment is included. No import has run; the production workflow remains gated on merge to `main`.
- OAPEN *Service Design Capabilities* is not ready for import: its own record says third-party-content exclusions have not been reviewed, and browser rendering is unverified. Keep it held rather than treating a CC BY metadata URI as complete clearance.
- A local OpenStax prototype manifest associates *Chemistry (OpenStax)* with the Rebus PDF SHA-256. It is invalid and must not be imported. Its discovery indicates the existing local “three prepared” set is not three verified, import-ready publications.
- Production remains at 63 publications and 68 editions. No book import was executed in this pass; actual collection growth is zero.

## Follow-up checkpoint — 2026-12-13

### Production and branch evidence

- Requeried production Supabase: 63 published publications, 68 published editions (63 current), 83 published assets, 2 published cover assets linked to 2 publications, 18,722 published passages, and 6,231 passages on current published editions.
- Inspected the deployed Library at `https://protheuslabs.github.io/Lycium/library/`. The initial skeleton resolved into the catalog; the desktop page still uses a flat, horizontally overflowing subject-chip row and has no persistent academic navigation sidebar. This is the observed production state, not the unmerged branch design.
- PR #24 now includes in-browser PDF text search, shareable publication detail pages, and APA citation copying via the existing CSL engine. These changes are branch-only and have not been deployed. The local Playwright run was blocked by the workspace install guard rejecting unapproved native dependency build scripts; no scripts were approved or bypassed.
- After the latest push, PR #24 checks were pending. PR #14's web build, API, source-index, code-size, worker, and visual checks had passed; its eight browser E2E shards and a secondary set of checks remained pending. The authorized import remains gated on the normal main-branch workflow.
- No production migration, publication import, cover upload, or storage change was performed in this follow-up.

### Newly completed branch work

- Publication detail uses a static-compatible `?publication={id}` URL, displays only stored publication/edition fields, offers the correct internal or federated reading action, and shows an outline only when structural content exists.
- Citation copying dynamically loads the existing CSL-based Citation Formatter and is disabled when author/year evidence is insufficient. Clipboard errors are announced accessibly.
- Original-PDF search remains local/transient and does not persist extracted text. Its existing reader text-layer highlights and bounded cache remain the selected implementation.

## Remaining product work

1. Expand verified authentic cover coverage without confusing book-text permissions with artwork rights; verify the second cover on its actual catalog tile after the page data loads.
2. Complete a Discover experience with useful nonempty shelves, an explicit All Publications destination, and compact desktop/mobile navigation; do not fabricate recommendations or popularity.
3. Improve publication detail pages, list view metadata, and real availability actions.
4. Resolve the local dev JSON-loading issue, the live catalog loading behavior, and complete desktop/tablet/mobile browser acceptance.
5. Reconcile PR #14 with current main and clear its actual gates; execute the approved Rebus workflow only after it is available on main, then verify storage delta and reader behavior.
6. Repair and independently test the Library search migration before applying it via the normal deployment path; current production search remains timed out.
7. Reconcile all other acquisitions to exact edition, rights, document fingerprint, duplicate, delivery, and approved storage evidence; import only candidates passing all gates.
8. Increase full-text coverage beyond 3 indexed publications, retaining extraction quality and source-page provenance.
9. Continue Reader navigation/search/annotation improvements and evaluate EPUB only after PDF and P0 catalog work are stable.
10. Complete the requested open-source implementation review and register adopted cross-tool primitives only where there are real consumers.

### Evidence refresh — 2026-12-13

- A fresh read-only production query confirms 63 published publications, 68 published editions, 83 published assets, and 2 registered cover assets linked to 2 publications.
- The 18,722 published passages include 6,231 passages on current published editions. Those passages cover only 3 current publications; total passage count must not be reported as current-edition coverage.
- The exact *Plato's Republic: An Introduction* edition PDF from the Library of Congress was retrieved successfully (351 pages, 10,525,261 bytes); its endpoint advertises byte ranges. The publisher credits the painting as public domain but separately credits the cover design to Anna Gatti. Do not register the composite cover until the design reuse basis is confirmed. Evidence: <https://books.openbookpublishers.com/10.11647/obp.0229.01.pdf#page=2>.
- The current PDF of *A Cool Brisk Walk Through Discrete Mathematics* is readable and its first page is the genuine cover, but its front matter separately identifies cover art copyright © 2014 Elizabeth M. Davies. The book's CC BY-SA 4.0 license is not sufficient evidence to reuse that artwork. Evidence: <https://stephendavies.org/coolBriskWalk.pdf#page=2>.
- No cover was added from either candidate; no publication, asset, or storage changes were made in production during this evidence refresh.
- PR #24 is open on `codex/library-maturation` at `ea0a702d`; its API, code-size, web-build, source-index, workers, and other required checks were still pending when rechecked. Its merge state is unstable, so it is not ready to merge or deploy.
- PR #14 (`codex/library-acquisition-resolution`) remains open with an unstable merge state. Preserve and reconcile that work; do not duplicate its acquisition/import implementation.
- The existing source-extraction adapter, Docling wrapper, and Library PDF/EPUB importers are the integration path for expanding indexed coverage. The next indexing change must use those contracts, preserve page and license provenance, and remain independently importable from the original publication artifact.
- A local extraction pilot for the current *A Cool Brisk Walk Through Discrete Mathematics* PDF matched the production edition exactly: SHA-256 `861eacfb7090f3b936893f03250c9a4aa2bf80b4c4e822d1f2992f0fe86321b6`, 254 pages, 1,753,103 bytes. `pypdf` extracted 390,860 characters from the 253 pages after the cover; 247 pages (97.6%) had at least 30 characters, with six blank or short pages. The cover page was excluded because its art is separately copyrighted. Some split-word artifacts remain, so this is evidence that an index is feasible, not approval to publish raw extraction without quality checks.
- No Library index artifact was imported or published as a result of this pilot. The production edition remains federated, with zero passage rows; indexing must be attached through a reviewed, idempotent enrichment import and must not change its delivery classification or upload its PDF binary.
- Reader improvement on `codex/library-maturation`: the original-PDF viewer now has a PDF.js-rendered page-thumbnail grid that reuses its loaded document and virtualizes rows; nearby thumbnail canvases render lazily. Four focused range-virtualization tests pass, and the full `@lycium/web` production build passes (243 static pages). Existing Kokoro and DuckDB dynamic-dependency warnings remain.
- Browser check: the local static Library catalog rendered, including its subject navigation and two available static publications. The static dataset did not provide an opened PDF-backed edition, so the new thumbnail overlay's rendered appearance and page-jump behavior remain unverified in-browser.
