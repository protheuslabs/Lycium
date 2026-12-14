# Library cover acquisition follow-up (2026-12-14)

## Verified candidate

Prepared an authentic cover for the production edition `otl-927-philosophical-ethics` / `otl-927-philosophical-ethics-pdf` (*Philosophical Ethics: A Guidebook for Beginners*, George W. Matthews, 2020).

- The exact edition PDF is 3,059,531 bytes and its SHA-256 is `2ec1dffaff2c41eeb577225bc3bad7d24894411c4e942f2d3470507017d99386`, matching the existing production source record.
- The exact PDF's page 8 states CC BY-SA 4.0 and separately credits icons. The OTL record reports the same license. The cover is page 1 of that edition; inspection found no separate cover-rights exclusion.
- The source PDF is available at [the author's edition PDF](https://gwmatthews.github.io/ethics/ethics-guidebook.pdf); the bibliographic record is [Open Textbook Library](https://open.umn.edu/opentextbooks/textbooks/philosophical-ethics).
- The derived JPEG is 600 x 900, 120,377 bytes, SHA-256 `e7bb2f7067ecb12579ada1c759c044f1992133064273041a8563b2d7fd0e5a9b`. Only blank page margins were cropped; the cover art was not edited.
- The source config records edition identity, rights evidence, attribution, source and output hashes, transformation, and an immutable GitHub asset URL.

## Import and production status

The cover-only importer dry-run accepted the configuration: one existing publication, one existing edition, one cover asset, and no publication, edition, passage, or managed-storage writes. The cover importer regression tests passed, including checks for scope-limited updates, stale-edition rejection, and no document-storage writes.

This is a prepared candidate, not a production import. Production currently has two registered cover assets; this candidate must go through the authorized main-branch `covers` workflow after PR #24 lands. No production database or storage mutation was performed in this worktree. If imported, the image is served from the repository's static asset and adds no managed Library storage.

## Rejected follow-up candidate

The exact PDF for *Introduction to College Research* (7,096,556 bytes) is rights-cleared under CC BY 4.0, but its first page is a plain title page without cover artwork. It was not presented as an authentic cover. This illustrates why a rights-cleared PDF is not by itself evidence of a usable cover image.

## Remaining work

- Register and verify this cover through the authorized production workflow; do not count it in production totals beforehand.
- Continue cover research using edition-matched publisher or source-PDF artwork, while checking cover-specific restrictions and recording provenance.
- Production's current cover count remains two until a live database read confirms the import.
