# Deep into Pharo: page-index review (2026-12-14)

## Edition identity and rights

- Publication: *Deep into Pharo* (Open Textbook Library edition 315, 2013).
- Published edition ID: `otl-315-deep-into-pharo-pdf`.
- Original PDF: https://files.pharo.org/books-pdfs/deep-into-pharo/2013-DeepIntoPharo-EN.pdf
- Exact PDF SHA-256: `deb3bbe733e91f7770c6a26b79419269201a547c61a22671b1897b48a0782754`.
- Verified document: 420 pages, 7,638,001 bytes.
- Authors: Alexandre Bergel, Damien Cassou, Stéphane Ducasse, and Jannik Laval.
- Rights: CC BY-SA 3.0, recorded by the exact OTL edition and PDF front matter. The edition, content nodes, and passages preserve authorship, license, and source URL.

## Extraction quality

The existing PDF indexer produced 173 outline nodes and 401 page passages (95.5% text-page coverage). All 401 passages are non-empty, contain no replacement characters, and have distinct normalized page text. Median passage length is 1,683 characters. Sixteen pages did not produce text passages; coverage is not a claim that all pages contain text or that figures are OCR-indexed. The generated index remains review-required until a human samples rendered pages and confirms heading/section alignment.

## Import boundary and status

A read-only production query confirmed the current published edition had 0 content nodes and 0 published passages before staging. The existing constrained `--content-only` importer dry-run passed for 173 nodes, 401 passages, and 0 assets. The manifest includes the exact original URL and fingerprint but no PDF binary; import only upserts content nodes/passages for this existing edition and cannot change publication metadata, covers, or storage.

This is a staged candidate, not a production import. Apply only through the authorized main-branch Library import workflow after human review and CI gates pass.
