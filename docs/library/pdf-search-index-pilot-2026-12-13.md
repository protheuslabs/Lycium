# PDF Search Index Pilot — 2026-12-13

## Scope and decision

Pilot the existing PDF extraction path against the exact published edition of *A Cool Brisk Walk Through Discrete Mathematics - version 2.2*. The output is an unmerged, review-required enrichment candidate. It is not a production import and does not alter publication delivery, storage, or catalog status.

## Exact-edition evidence

- Publication: `otl-843-a-cool-brisk-walkthrough-discrete-mathematics-davis`
- Edition: `otl-843-a-cool-brisk-walkthrough-discrete-mathematics-davis-pdf`
- Source: `https://stephendavies.org/brisk.pdf`
- Rights: exact OTL edition record and PDF front matter identify CC BY-SA 4.0; commercial redistribution is permitted under that license, subject to attribution and share-alike terms.
- Fingerprint: SHA-256 `861eacfb7090f3b936893f03250c9a4aa2bf80b4c4e822d1f2992f0fe86321b6`
- PDF: 254 pages, 1,753,103 bytes. The fingerprint and page count matched the production edition record.
- Delivery remains federated. No PDF binary was uploaded and no managed-storage budget was used.

## Extraction result

- Extractor: `pypdf` plus the repository's existing PDF line normalization and prose repair helpers.
- The PDF's native outline provides 12 non-cover destinations; the output preserves those headings and the physical PDF page number for each passage.
- The front cover (physical page 1) was excluded because its artwork has separate copyright evidence. Front matter remains indexed with page provenance.
- 247 of 253 eligible pages yielded at least 30 cleaned characters: 97.63% page coverage and 390,838 extracted characters.
- Six pages were skipped for insufficient extractable text: 4, 8, 14, 64, 200, and 226.
- The largest page passage is 2,430 characters. Passage IDs and anchors are stable and page-based.
- Focused builder tests: 4 passed, including exact-fingerprint enforcement, license/page provenance, insufficient-text rejection, and front-matter/outline transition.

## Quality status and next gate

The candidate remains `review-required`. A sample review found line-wrap artifacts and split words, so page coverage alone is not a quality signal. Before attaching this index to the published edition, review representative pages across chapters, assess mathematical notation and reading order, and confirm passage search quality. The normal Library importer must then validate the enrichment as an idempotent update to the existing edition. Do not change the edition's federated delivery classification or import a document binary.

No production passages, catalog records, cover assets, or storage objects were changed by this pilot. Production counts therefore remain unchanged.

## Extraction-mode comparison

Compared pypdf's default text extraction with its built-in layout mode on representative front-matter and chapter pages. Layout mode repaired a few split tokens (for example, a street name and state abbreviation on page 2), but merged adjacent words on other chapter pages (for example, `Sets are` and `If the`). Neither mode is consistently superior, so the builder retains the default extraction plus the repository's existing cleanup helpers. PyMuPDF was not available in this runtime; no dependency was added solely for this pilot. This reinforces the manual quality gate rather than justifying a page-wide automatic mode switch.
