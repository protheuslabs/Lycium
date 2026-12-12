# Provider acquisition matrix — 2026-12-11

Observed results only. A discovered candidate is not an acquired or reader-verified book.

| Provider | Observed discovery | Acquired this pass | Rights and delivery status | Next action |
| --- | --- | ---: | --- | --- |
| Open Textbook Library | 500 candidates; read-only catalog reconciliation found 31 matches among 63 published records, leaving 469 unique candidates | 0 | Short license labels are not exact edition evidence. Earlier screening found 39 potentially redistributable records with a PDF URL to probe; many remaining PDF fields are landing pages. | Review attribution / attribution-sharealike candidates with working document links; prove edition license before download. |
| OAPEN | Official book set advertises 51,748 records; observed first OAI-PMH page contains 100 records and a resumption token | 0 | Original bitstream metadata can include exact rights URI, size, checksum, and stable PDF URL. Browser compatibility remains unprobed. | Harvest one page at a time, then validate academic relevance, exact rights, actual download, and delivery independently. |
| Project Gutenberg | Official compressed CSV scan visited 5,742 rows and emitted the first 5,000 academic-keyword matches | 0 | Candidates are landing-page/RDF only. Rights must be checked per title and territory; no content was downloaded. | Keep as a public-domain candidate pool; only process titles with verified applicable rights and compliant access path. |

## Direct OAPEN observation

The first `ListRecords` response used the documented `xoai` format. A sampled record for *Wissenschaft weltoffen 2021* exposed book type, DOI `10.3278/7004002tew`, two ISBNs, 120 pages, an original PDF of 16,226,217 bytes, MD5, and an original-bitstream CC BY-SA 4.0 URI. This is evidence that OAPEN's page-level metadata can support edition-aware acquisition; it is not an import. See [OAPEN metadata documentation](https://oapen.org/article/metadata).

## Interpretation

The OTL queue contains 469 unique candidates, currently held for rights review. The Gutenberg run produced candidates, not acquisitions. OAPEN has only had one metadata page observed and has not been downloaded or rendered. No download or import success rate is claimed. The primary bottleneck is now exact rights and document validation at candidate scale, not catalog discovery.
