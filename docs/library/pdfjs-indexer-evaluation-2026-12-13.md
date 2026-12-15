# PDF.js passage-index extraction evaluation

## Scope

Compared the optional PDF.js text-layer extractor with the existing pypdf extractor using the exact 2015 OpenStax *Chemistry* PDF already identified by the Library production artifact workflow. This evaluates text extraction only; it does not change the original document, production records, passage index, or managed storage.

## Source identity

- Edition: OpenStax *Chemistry* (2015), eCampusOntario DSpace item `123456789/236`.
- Source record: [eCampusOntario Open Library item](https://openlibrary-repo.ecampusontario.ca/jspui/handle/123456789/236).
- Direct document: [Chemistry-LR.pdf](https://openlibrary-repo.ecampusontario.ca/jspui/bitstream/123456789/236/3/Chemistry-LR.pdf).
- SHA-256: `a2637ddf9f3a89f568bfc0af9b9b1f99a02e2ecd811009148145c9fc81bd730f` (matches the existing production artifact fingerprint).
- Download size: 42,160,930 bytes.
- Rights recorded for this edition: CC BY 4.0, with OpenStax names, logos, and marks excluded from the license.

## Results

| Measure | Existing pypdf | PDF.js text layer |
| --- | ---: | ---: |
| PDF pages | 1,393 | 1,393 |
| Indexed page passages | 1,391 | 1,391 |
| Page coverage | 99.86% | 99.86% |
| Skipped pages | 1, 4 | 1, 4 |
| Extracted characters | 2,774,581 | 2,826,789 |
| Replacement characters | 0 | 0 |
| Elapsed extraction and indexing | 17.68 s | 8.39 s |

The two skipped pages are image/cover pages under the current 30-character minimum; they are not evidence of missing body-text coverage. Both outputs retain 205 outline entries and remain `review-required`.

## Assessment and decision

PDF.js completed this real 41 MB edition faster and produced approximately 1.9% more characters, while matching pypdf's page coverage. This is a useful alternate path for books whose current extraction has spacing or reading-order defects. It is not enough evidence to declare PDF.js universally better: character count and page coverage do not measure duplicate text, column order, table fidelity, equation quality, or semantic correctness. No production reindex was performed.

Next, compare representative body pages visually against both extracted versions, including a prose page, a two-column/table page, and an equation-heavy page. Promote per edition only when those checks show a concrete quality improvement; preserve the pypdf path as the default otherwise.

## Reproduction

Use `scripts/library/build_pdf_search_index.py` with `--extractor pypdf` or `--extractor pdfjs`, the exact expected edition hash, and the same source/license metadata. Generated indexes must remain review-required until page-level quality review is complete.
