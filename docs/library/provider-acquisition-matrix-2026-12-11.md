# Provider acquisition matrix — 2026-12-11

Observed results only. A discovered candidate is not an acquired or reader-verified book.

| Provider | Observed discovery | Acquired this pass | Rights and delivery status | Next action |
| --- | --- | ---: | --- | --- |
| Open Textbook Library | 500 candidates; read-only catalog reconciliation found 31 matches among 63 published records, leaving 469 unique candidates | 0 | Short license labels are not exact edition evidence. Earlier screening found 39 potentially redistributable records with a PDF URL to probe; many remaining PDF fields are landing pages. | Review attribution / attribution-sharealike candidates with working document links; prove edition license before download. |
| OAPEN | Official book set advertises 51,748 records; a three-page run produced 268 book candidates from 300 records | 1 locally acquired, 0 imported | Across these pages, 96 candidates had exact CC BY / CC BY-SA / CC0 identifiers and PDFs; 40 of those PDFs were under 5 MB. One CC BY 4.0 PDF was acquired and verified; direct browser delivery is blocked by missing CORS and Range support. | Review third-party exclusions and process through the authorized importer after the gated PR merges. |
| Project Gutenberg | Official compressed CSV scan visited 5,742 rows and emitted the first 5,000 academic-keyword matches | 0 | Candidates are landing-page/RDF only. Rights must be checked per title and territory; no content was downloaded. | Keep as a public-domain candidate pool; only process titles with verified applicable rights and compliant access path. |

## Direct OAPEN observation

The first `ListRecords` response used the documented `xoai` format. A sampled record for *Wissenschaft weltoffen 2021* exposed book type, DOI `10.3278/7004002tew`, two ISBNs, 120 pages, an original PDF of 16,226,217 bytes, MD5, and an original-bitstream CC BY-SA 4.0 URI. A fresh three-page harvest produced 268 book records from 300 OAI records, including 96 exact CC BY/BY-SA/CC0 PDF records and 40 under 5 MB.

The next page yielded *Service Design Capabilities* (2021, DOI `10.1007/978-3-030-56282-3`), with an original-bitstream CC BY 4.0 URI. The PDF was fetched from OAPEN, validated as an unencrypted 99-page PDF, measured at 2,335,510 bytes, and fingerprinted (SHA-256 `66009d832167ed11ca6a758a95b7fdc738e22a8d6a375a62cee4712999a90e51`). Production duplicate search returned no title/DOI match. A range request received HTTP 200 with no `Content-Range`; the response did not include `Access-Control-Allow-Origin` for the Lycium origin. It is locally acquired but not yet imported, and the exact record is in `scripts/library/acquisition-records/oapen-service-design-capabilities-2021.json`. See [OAPEN metadata documentation](https://oapen.org/article/metadata).

## Interpretation

The OTL queue contains 469 unique candidates, currently held for rights review. The Gutenberg run produced candidates, not acquisitions. OAPEN's three-page discovery tranche contains 268 book candidates; one has been downloaded and file-validated but not imported. The saved OAI resumption token failed when reused in a later process, so cross-run token persistence is not yet dependable; bounded in-run pagination works. No reader-rendering verification or batch download success rate is claimed. The primary bottleneck is exact rights and document validation at candidate scale, not catalog discovery.
