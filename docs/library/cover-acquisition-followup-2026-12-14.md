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

## Second verified cover candidate

Prepared a cover-only manifest for the existing current edition `otl-1240-principles-of-managerial-accounting-pdf` (*Principles of Managerial Accounting*, Christine Jonick, 2017).

- The exact publisher PDF is 3,817,028 bytes and SHA-256 `2da84c761a604accb2e89a8b895f6ba66370dcd7ca27cb96d3dd3f400d68c1ca`, matching the production edition fingerprint.
- Page 4 of that exact PDF states the book is CC BY-SA 4.0, credits the cover design/layout to Corey Parson, and specifically credits the cover image to Scott Rodgerson, CC0. The book's broader license is kept on the cover composite; the photograph's CC0 credit is retained separately.
- The cover asset is a 600 x 776 JPEG, 125,037 bytes, SHA-256 `aff6159e7b7d6232b6165ec012e6fefd3b5b7f8c9f8b6449517b934e4a35d340`. It is rendered from page 1 with its full page aspect ratio preserved; no crop or artwork edits.
- The immutable image URL points to commit `eb06f641bd130c4bcf634a8db74397e3728e0546`.

The second manifest is prepared but not production-imported. It must be validated and applied only through the approved main-branch cover workflow after PR #24 merges.

Prepared a third cover-only manifest for *Principles of Financial Accounting* (Christine Jonick, 2017), the current `otl-640-principles-of-financial-accounting-pdf` edition:

- The exact publisher PDF is 5,296,257 bytes with SHA-256 `ddc74629d85972a05bc362c0e3f3a23e678b4869c8b97a512aba00bf1a220174`, matching the production edition fingerprint.
- Page 4 records CC BY-SA 4.0 for the book, separately credits the cover image to Scott Rodgerson under CC0, and credits cover design/layout to Corey Parson.
- Its 600 x 776 JPEG is 120,334 bytes, SHA-256 `58d4a4a7468bab2ccd3a5e0a3454008431aaa9cd2a5978169987b2d0de99c777`; it preserves the full page aspect ratio without cropping.
- The immutable image URL points to commit `e6157772f6076b50be2aa672372ab2c09aed07ec`.

This third manifest is also prepared only. It has not changed production counts or storage.

## Cover candidates deliberately not used

- *British Literature I Anthology* has a publisher cover, but its exact PDF says the book-wide CC BY-SA license excludes incorporated content and only says its images are believed to be public domain or compatibly licensed. The cover painting is not individually identified or rights-cleared in the inspected front matter, so no cover asset was created.
- OpenStax cover images were not adopted. The current official OpenStax site explicitly excludes OpenStax book covers and marks/logo from the textbook Creative Commons license, so the book's text license is insufficient cover permission.

## Production reconciliation

A fresh read-only Supabase query on 2026-12-14 reports 63 published publications, 68 published editions, and 18,722 published passages. Exactly two published publications have a non-null cover pointer, and both point to published assets of kind `cover`. None of the three candidates in this report is registered in production yet.

The 20 unique publication IDs in `otl-verified-batch-2026-12-11.json`, `otl-acquisition-batch-2026-12-11-part2.json`, and `otl-acquisition-batch-2026-12-11-part3.json` are all already `published` in Supabase. Their local source-config status of `draft` is not evidence of pending production imports and must not be counted as collection growth. These configs are not assumed to be the three separately reported pending publications.
