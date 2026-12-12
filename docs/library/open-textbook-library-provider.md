# Open Textbook Library provider

Lycium reads the Open Textbook Library's public JSON API (`/textbooks.json?page=N`) and produces a review batch. OTL states that its catalog metadata is public domain/CC0, but this does **not** change the individual textbook's license. The adapter preserves the catalog's license label and requires exact license evidence before import.

## Candidate/import gates

- Exclude ND/no-derivatives licenses.
- Flag NonCommercial licenses for explicit legal/product-scope review rather than assuming they are suitable for Lycium.
- For other license labels, retain the OTL record as evidence but require the exact license URL/version from the textbook or publisher before import.
- Only treat HTTPS PDF format URLs ending in `.pdf` as direct-file candidates. Landing pages require separate resolution and review.
- Require an observed valid partial response and browser-readable CORS `Content-Range` before importing into the embedded PDF reader.
- Keep browser rendering as a separate verification state; a successful endpoint probe is not a rendering test.
- Use the existing Library importer and stable IDs derived from the OTL record ID. The adapter never downloads or uploads PDF bytes.

Run `node scripts/library/providers/open_textbook_library.mjs --limit=100 --verify` to refresh and probe the first 100 catalog candidates. The default output is `scripts/library/candidate-batches/otl-100.json`; use `--out=PATH` to choose another report location. The batch is a review artifact, not a command to publish records.

## Initial 100-title review (2026-12-10)

The saved candidate artifact returned 100 records over pages 1-10: 72 had a NonCommercial label, 24 had an Attribution/GNU label requiring exact license-version evidence, and 4 had a NoDerivatives label. Forty-five listed direct `.pdf` paths. Their probes yielded 29 `external_link_only`, 15 `incompatible`, and 1 observed `external_range`; none exposed `Content-Range` to the deployed Lycium origin. Thus zero titles met both the license and embedded-reader gates. No records were imported from this batch.

The next expansion should continue through additional OTL pages and seek direct CORS-compatible sources, or explicitly support external-link-only reading before counting non-CORS books as readable. Do not weaken the import gate or claim the 50-title target from catalog metadata alone.

## Delivery-mode recheck (2026-12-10)

A PDF may qualify for `external_full` even when range requests are unavailable or their headers are not exposed, provided a separate ordinary GET returns HTTP 200, a valid PDF body, and browser-allowing CORS headers. Do not require exposed `Content-Range` for this mode. Conversely, a `206` response without `Access-Control-Allow-Origin` is not browser-readable by Lycium's cross-origin PDF.js viewer, even if the source itself supports ranges. Keep `external_full`, `external_range`, CORS failure, license review, and PDF.js rendering as separate outcomes.

In the 100-record OTL batch, 45 records had direct PDF-looking URLs; 29 produced partial responses but lacked `Access-Control-Allow-Origin` on both ranged and ordinary retrieval, 15 returned non-PDF payloads, and one produced a valid CORS-readable full-file response. No record in that batch is currently license-cleared for import. Of 55 records without a direct PDF URL, representative review resolved several to authoritative publisher/author pages but did not verify a direct asset in every case; see [provider compatibility matrix](provider-compatibility-matrix.md).
