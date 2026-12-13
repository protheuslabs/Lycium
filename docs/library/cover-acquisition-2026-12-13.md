# Library Cover Acquisition Check — 2026-12-13

## Production baseline

Read-only audit of the current Supabase Library project found 63 published publications, 68 published editions, and 81 registered assets. None of the 63 publications currently has a `cover_asset_id`. The 61 current editions with original-document assets use `original-document`; the other five current-edition assets are figures. The current catalog therefore has zero registered authentic covers.

The production asset table records original PDFs totaling about 1.19 GB by source file size; this is not the same as managed storage consumption. Prior storage audit measured approximately 41.8 MiB of managed storage. Federated `external_url` PDFs are not managed storage objects.

## Prepared authentic cover

One cover was acquired from the exact published source PDF for *Yet Another Introductory Number Theory Textbook (Cryptology Emphasis Version)*, edition `otl-673-yet-another-introductory-number-theory-textbook-cryptology-emphasis-version-pdf`.

- Source: [author-hosted PDF](https://www.poritz.net/jonathan/share/yaintt.pdf), rendered page 1.
- Source PDF SHA-256: `44ae6b2b3dd3c44ee4a6c59c57b623861cabae2a33d1d057df99a1e5c6dcb09f`, matching the current production edition asset record.
- Cover file: `apps/lycium-web/public/library-covers/otl-673-yaintt-r1.png` (773 × 1000, 52,918 bytes).
- Cover SHA-256: `6a43e7a72f93ab61eca87f2f696e2f083d45ec85df9ecc44fcd9c0a1a1893749`.
- Rights: the PDF preface explicitly states CC BY-SA 4.0. The title page has no separate rights notice. Attribution and evidence are recorded in `scripts/library/cover-acquisition-manifest-2026-12-13.json`.
- State: prepared locally, not yet registered as a production `library_assets` row or linked to `library_publications.cover_asset_id`. No production object was uploaded and production asset counts/storage remain unchanged.

## Rights rejection

The first apparent cover candidate, *A Cool Brisk Walk Through Discrete Mathematics*, was not accepted. While the book is CC BY-SA 4.0, its exact PDF explicitly identifies the cover art as separately copyrighted to Elizabeth M. Davies. The book license alone does not clear that artwork. The cover remains excluded pending independent permission or a separately licensed cover source. See the [authoritative university repository record](https://scholar.umw.edu/computer_science/1/) and [PDF rights page](https://math4cs.university/textbooks/davies.pdf#page=2).

## Integration blocker

The checked-out workspace has no Supabase service credential available to the existing importer, and a read-only SQL connector cannot upload a Storage object. The cover must not be linked to a public production record until the static asset is deployed or uploaded through the approved Library importer, and the resulting asset row and publication reference can be verified. This avoids a public cover URL that would currently return 404.

The existing importer remains the preferred production path; no separate uploader or new storage service was introduced in this pass.
