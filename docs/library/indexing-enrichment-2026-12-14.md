# Library indexing enrichment: Bad Ideas About Writing

## Production change

On 2026-12-14, added page-aligned full-text indexing to the already-published edition `otl-794-bad-ideas-about-writing-pdf` using the repository's content-only Library import contract. The exact PDF was fetched from the publisher endpoint, independently checked as a valid 382-page PDF, and matched the edition's existing stored SHA-256 (`dd825e5e8975ff148908a5d4b6c04e8ef9425bc60e5e3a49a25b9d4a6bfd7a89`) and 2,425,678-byte size.

The production edition now has one `page-indexed-text` content node and 361 published passages, each with a stable page anchor, physical PDF page, source URL, attribution, and edition-specific license evidence. The 21 pages with fewer than 40 extracted characters were omitted. All passages received PostgreSQL-generated full-text search vectors; a production search returned relevant ranked page results. No original PDF, cover, publication, or edition record was replaced, and no document binary was uploaded.

## Rights and provenance

The exact edition's PDF front matter states CC BY 4.0 and identifies the original cover photo as public domain. The current publisher landing page shows a conflicting CC BY-NC-ND 4.0 notice. The edition-specific PDF SHA matches the already-published artifact, and the discrepancy is retained in every passage's license exception and the edition import report rather than silently normalized. This is an evidence record, not a legal opinion. [Exact-edition PDF, rights page](https://textbooks.lib.wvu.edu/badideas/badideasaboutwriting-book.pdf#page=2) · [Current publisher page](https://textbooks.lib.wvu.edu/badideas/index.html).

## Extraction scope and limitations

- Extractor: existing `pdfjs-dist@6.2.108` dependency, reusing the Library's PDF.js implementation rather than adding a parser dependency.
- Anchoring: one passage per nontrivial source page; passage IDs and anchors are deterministic from the edition and page number.
- Quality checks: 382 pages observed, 361 indexed, 21 short/blank pages skipped, zero Unicode replacement characters, maximum passage length 2,803 characters.
- Structure: the PDF outline contains only front-cover/file-name/back-cover entries, so no chapter hierarchy was fabricated. The record is explicitly page-indexed and does not claim structured chapter extraction.
- Delivery: the original remains federated and externally hosted; CORS/browser-rendering status was not changed by this indexing operation.
- Storage: no managed document bytes or cover bytes were added.

## Follow-up

1. Verify page-result navigation and citation display in the deployed Library search UI.
2. Reconcile the current publisher landing-page license notice with the edition-specific grant before using the text for adapted works; keep exact-edition provenance either way.
3. Repeat this content-only enrichment for additional already-published, rights-cleared editions with no indexed passages, preserving exact edition hashes and page anchors.
