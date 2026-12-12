# Library Acquisition Growth - 2026-12-11

## Result

Five additional Open Textbook Library publications were imported and published to the hosted Library through the existing publication/edition/asset model. The public catalog now contains 10 publications (up from 5). No PDF binaries were uploaded; each source is preserved as a public, attributed original-document asset with its provider provenance and structured license evidence.

| Publication | License shown by OTL | Pages | Acquired PDF | Browser delivery | Reader check |
|---|---|---:|---:|---|---|
| Introduction to Statistical Thinking | CC BY (version not specified in OTL record) | 380 | 2,376,991 B | Full-file PDF.js | Rendered in hosted reader |
| Java, Java, Java: Object-Oriented Problem Solving | CC BY (version not specified in OTL record) | 856 | 5,885,059 B | Federated source link | Deployed code still attempted PDF.js and showed `Failed to fetch`; source-mode fix is in this change |
| Introduction to GNU Octave: A Brief Tutorial for Linear Algebra and Calculus | CC BY-SA (version not specified in OTL record) | 182 | 17,798,377 B | Federated source link | Same deployment gap |
| Producing Open Source Software: How to Run a Successful Free Software Project | CC BY-SA (version not specified in OTL record) | 233 | 1,171,593 B | Federated source link | Same deployment gap |
| Statistical Inference for Everyone | CC BY-SA (version not specified in OTL record) | 242 | 6,517,420 B | Full-file PDF.js | Rendered in hosted reader |

The OTL catalog records display the license family but do not state a version. The records intentionally preserve that uncertainty rather than inventing a CC license version. Rights clearance is based on the acquisition audit; provenance retains the exact OTL edition record used as evidence. Attribution is stored on each original-document asset.

## Delivery verification

Probes were made from the deployed Lycium origin and limited to reading at most 1 KiB before cancelling the response stream. This keeps verification from downloading whole PDFs.

- Statistical Thinking: `Range` probe returned a valid `206` PDF, but `Content-Range` was not CORS-exposed. A normal non-range `200` response returned valid PDF bytes with `Access-Control-Allow-Origin: *`. It is configured as `pdfjs_full`.
- Statistical Inference for Everyone: same successful full-file browser-origin behavior; the server labels the response `application/octet-stream`, but the PDF signature is valid. It is configured as `pdfjs_full`.
- Java, GNU Octave, and Producing OSS: valid partial PDF responses were observed, but the hosts did not expose the CORS headers needed by PDF.js. These are configured as federated links, not failed imports and not embedded-reader sources.
- Browser rendering was directly verified for the two full-file titles: the hosted reader rendered page 1 and reported the full 380-page and 242-page documents.
- The currently deployed frontend still used the older attempt-to-embed behavior for Java and displayed `Failed to fetch` with a direct-source link. The new federated handling is included in this change and must be deployed before those three books can be considered verified in the updated UX.

## Collection reconciliation

- Rights-cleared candidate set from the previous acquisition audit: 50 titles.
- Acquired local PDF corpus: 68 PDFs, approximately 1.1 GB; it is not a one-file-per-title set.
- Duplicate identified in that corpus: `otl/forallx.pdf` and `otl-batch/an-introduction-to-formal-logic-54.pdf`, both 638,146 bytes, 154 pages, SHA-256 `b3dc1d216c7e5f06865a604579c202d5fa793ff59d4bdf99daa75c96ae341355` (one publication, not two).
- This batch reconciles five local acquisitions to five exact OTL publication records and publishes their OTL IDs and version-specific source URLs. The batch manifest records each local filename, byte count, page count, and SHA-256, separately from the external delivery URL.
- Storage use did not increase for this batch. Existing managed storage remains at six objects / about 42.6 MB; current hosted Library totals are 10 publications, 15 editions, 28 assets, and 28 source records.

## Next acquisition work

The 25-publication milestone is not complete. Continue with already acquired, license-cleared titles in bounded batches. Prefer OpenStax and repositories with verified full-file browser access for managed-reader UX; otherwise preserve a federated source link when legal access is sound but browser CORS is not. Keep exact license-version uncertainty visible, preserve edition identifiers, deduplicate by file fingerprint, and do not upload binaries unless an authorized, quota-safe storage path is explicitly selected.
