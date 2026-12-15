# Library production audit — 2026-12-14 UTC

## Verified hosted inventory

Read-only queries against the connected Lycium Supabase project confirmed:

| Measure | Live value |
| --- | ---: |
| Published publications | 63 |
| Published editions | 68 |
| Published assets | 83 |
| Published cover assets | 2 |
| Publications linked to a cover | 2 |
| Published passages, all editions | 18,722 |
| Current editions with published passages | 3 |
| Current publications represented in published passages | 3 |
| Published passages on current editions | 6,231 |

The sum of published asset `file_size_bytes` for managed assets is 43,875,614 bytes. This is a database metadata total, not an independently verified storage-provider quota or billing measurement.

## Production browser checks

- The public Library route loaded 63 titles and rendered the publication catalog.
- The deployed catalog still says “Read trusted, locally stored textbooks and learning resources,” although the collection includes source-hosted/federated titles. It also exposes a long flat row of raw subject labels. These are known production gaps; the corrected discovery copy and taxonomy work are in PR #24 and are not deployed yet.
- Continue Reading displayed saved publication entries, but the live production cards used generic book symbols rather than the available cover-oriented artwork. Only two of 63 publications currently have registered cover assets.
- The OpenStax Chemistry detail view showed the exact 2015 edition, 1,393 pages, CC BY 4.0 license, attribution requirements, original record, and a Read action. Its cover is a typographic fallback, not an authentic cover.
- Read opened the production PDF.js workspace. The original 42,160,930-byte PDF rendered, its contents outline was available, and navigating from page 91 to page 100 displayed the corresponding page content. The initial loading state cleared; no persistent Reader failure was reproduced.
- A direct HTTP range probe against the same managed object returned `206 Partial Content`, the requested `Content-Range`, and a PDF response. The browser-render check independently confirmed actual PDF.js rendering.

## Change and deployment state

- Library discovery/indexing/cover-rights changes are in [PR #24](https://github.com/protheuslabs/Lycium/pull/24), branch `codex/library-maturation`; it is open and unmerged.
- At the time checked, the PR's required GitHub checks were still queued. Production therefore remains unchanged by that work.
- The additional taxonomy coverage for Education, Environmental Studies, Law, Library & Information Science, and Arts & Music is in commit `8f060613` on that PR branch. The focused taxonomy suite passed (3 tests).
- Mobile and tablet layouts were not re-verified in this pass because the available browser-control surface did not provide viewport resizing. Do not treat desktop inspection as responsive acceptance.

## Highest-value remaining work

1. Merge and deploy the existing catalog corrections only after required CI passes; then verify the deployed copy and browse taxonomy.
2. Increase authentic, edition-specific cover coverage using independently verified cover rights. The current count is 2/63, not zero.
3. Expand current-edition passage indexing beyond 3 publications. Keep extraction quality review and source-page attribution explicit; a generated index is not automatically publication-ready.
4. Verify responsive catalog, details, and Reader layouts at desktop, tablet, and mobile widths.
5. Measure storage usage from the provider's authoritative usage interface before further managed uploads; the database size sum above is only metadata.

This audit records observed production behavior and does not change production records, storage, publication status, or reader data.
