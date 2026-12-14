# Library Cover Acquisition Check — 2026-12-13

## Verified production baseline

Read-only production counts now show 63 published publications, 68 published editions, and 83 published assets. Two publications have linked, published cover assets. Their static image files total 132,903 bytes; they are served from immutable GitHub revision URLs, not Supabase Storage. No PDF binaries were uploaded for this cover work.

## Registered authentic covers

### Yet Another Introductory Number Theory Textbook (Cryptology Emphasis Version)

- Edition: `otl-673-yet-another-introductory-number-theory-textbook-cryptology-emphasis-version-pdf`.
- Cover: `apps/lycium-web/public/library-covers/otl-673-yaintt-r1.png` (773 × 1000, 52,918 bytes); SHA-256 `6a43e7a72f93ab61eca87f2f696e2f083d45ec85df9ecc44fcd9c0a1a1893749`.
- Source: [author-hosted PDF](https://www.poritz.net/jonathan/share/yaintt.pdf), page 1. A fresh download measured 881,013 bytes and SHA-256 `44ae6b2b3dd3c44ee4a6c59c57b623861cabae2a33d1d057df99a1e5c6dcb09f`, matching the published original-document asset record.
- Rights: PDF preface states CC BY-SA 4.0; no separate rights notice was found on the cover page. The source PDF is authoritative for the edition. Attribution is recorded in the production asset and `scripts/library/cover-acquisition-manifest-2026-12-13.json`.
- Production asset: `cover-otl-673-yaintt-r1`; linked to the publication. The direct cover URL rendered successfully in the deployed catalog during the earlier browser check.

### Bad Ideas About Writing

- Edition: `otl-794-bad-ideas-about-writing-pdf`.
- Cover: `apps/lycium-web/public/library-covers/otl-794-bad-ideas-r1.jpg` (450 × 675, 79,985 bytes); SHA-256 `f46b75015236c0b59cdff73722c7b0eb16f80119f2d52607cedb72de92286cad`.
- Source: [WVU Libraries PDF](https://textbooks.lib.wvu.edu/badideas/badideasaboutwriting-book.pdf), page 1. Downloaded PDF SHA-256 `dd825e5e8975ff148908a5d4b6c04e8ef9425bc60e5e3a49a25b9d4a6bfd7a89` and size 2,425,678 bytes match the current production edition asset exactly.
- Rights: the exact PDF front matter identifies the original cover photograph as public domain and states the book is CC BY 4.0. The [WVU repository record](https://researchrepository.wvu.edu/dpi-textbooks/1/) corroborates the edition and license. Cover provenance is in `scripts/library/cover-acquisition-otl-794-2026-12-13.json` and the production asset row.
- Production asset: `cover-otl-794-bad-ideas-r1`; linked to the publication. The immutable cover URL rendered successfully in Chrome. The catalog route itself remained on a loading skeleton during that same check, so a second card-level visual verification remains outstanding.

## Rights rejection

*A Cool Brisk Walk Through Discrete Mathematics* remains excluded as a cover source. Although the book is CC BY-SA 4.0, its exact PDF separately identifies the cover art as copyrighted to Elizabeth M. Davies. The book license does not clear that artwork. See the [University of Mary Washington record](https://scholar.umw.edu/computer_science/1/) and [PDF rights page](https://math4cs.university/textbooks/davies.pdf#page=2).

Two additional candidates were checked during the follow-up and not registered:

- *Math in Society, Edition 2.5*: the exact published PDF checksum and front matter confirm the edition and credit the front-cover photo to Jan Tik under CC BY 2.0. The PDF's first page is a title/contents page, not a cover. OpenTextBookStore's available thumbnail is labeled Edition 2, so it is not used for the Edition 2.5 record. See the [exact Edition 2.5 PDF](https://www.opentextbookstore.com/mathinsociety/2.5/MathinSociety.pdf) and [OpenTextBookStore catalog record](https://www.opentextbookstore.com/details.php?id=1).
- *World History: Cultures, States, and Societies to 1500*: eCampusOntario lists an edition-matched cover file and credits its underlying photograph as CC0, but the record does not explicitly license the full eCampusOntario-branded cover composition. The complete image is therefore held rather than redistributed. See the [eCampusOntario item and file description](https://openlibrary-repo.ecampusontario.ca/jspui/handle/123456789/495).

## Cover-specific import safeguard and next candidate

The covers-only importer now requires asset-level rights evidence with `evidenceScope: "cover-image"`, an HTTPS evidence URL, and an evidence type. A focused regression test confirms that publication-level evidence blocks the asset write and publication pointer update.

Jim Hefferon's *Linear Algebra*, 4th edition (`hefferon-linear-algebra-4e-pdf`), is published/current in production with no cover pointer. Its prepared page-one cover is an edition-specific, lightweight repository asset with an immutable raw GitHub URL returning HTTP 200; the source config records exact PDF/source evidence and cover attribution. It remains queued for the existing covers-only importer. No direct SQL write was used, and the production cover count remains two.

## Storage and remaining cover work

The two covers use 132,903 bytes of static repository assets and zero additional managed storage. This is separate from the 43,875,614 bytes of published managed-asset metadata recorded in the production audit; that metadata total is not a live Storage API measurement. Continue to check cover-image rights independently of book-text licenses, verify every image against the exact edition, and prefer lightweight source-page renders only when the page artwork is cleared.

The previous version of this report incorrectly said that no cover assets were registered, that the first cover was not linked, and gave a conflicting source PDF hash. Those statements are superseded by the production `library_assets` and `library_publications.cover_asset_id` records cited above.
