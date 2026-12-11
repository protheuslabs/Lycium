# Lycium Library Hosted Collection Audit

**Audit date:** 2026-12-11  
**Project:** Lycium Supabase (`zajrnesqcvqcyudrhhkf`)  
**Purpose:** Distinguish hosted learner-accessible records from local seed and acquisition files.

## Hosted snapshot

The connected Supabase project was active and healthy during the latest Library import and read-back verification.

| Record type | Hosted count | Notes |
| --- | ---: | --- |
| Publications | 58 | All currently published |
| Editions | 63 | Includes published historical editions; each publication has a current published edition |
| Assets | 76 | Includes non-document assets; an asset row is not necessarily a distinct book |
| Source records | 124 | Published source provenance records |
| Original-document assets on current editions | 56 | 14 `pdfjs_full`, 39 federated, and 3 older assets with no delivery-mode classification; 10 browser-rendered |

As of 2026-12-11 after the continued acquisition batch, the public catalog contains 58 publications, 63 editions, 76 assets, and 124 source records. Among current-edition original-document assets, 14 are configured for direct PDF.js full-file reading, 39 are federated because their hosts deny browser CORS, and 3 older assets have no normalized delivery mode. Two publications still have no current-edition original-document asset and should be checked separately before treating them as unavailable. The 29 newest records retain edition-specific license evidence, SHA-256, page counts, file sizes, and external URLs; no binaries were uploaded.

The public RLS policies require published publication and edition records, and published/public assets with either a managed `library-public` object or an HTTPS external URL. The `source_records` table has RLS enabled but no public SELECT policy in the inspected policy set. Its currently published rows therefore are not directly exposed by that table's public policy. Nevertheless, keeping provenance in draft during an incomplete import gives the lifecycle a safer and more accurate state.

## Local data is not hosted availability

The checked-in public Library seed manifest contains 2 publications and 7 editions. The verified acquisition records document 50 acquired, rights-cleared OTL publications plus a separate 11-record acquisition ledger; 29 currently have hosted catalog records. The temporary acquisition directory contains 68 PDF files totaling approximately 1.1 GB. These are distinct measurements:

- The checked-in manifest is local seed data.
- The acquisition manifest is research evidence and local acquisition metadata.
- The temporary PDFs are local files, not Library records or learner-accessible hosted documents.

No inference that the full 50 titles are hosted or browser-readable is warranted from the local corpus size. The 29 hosted entries have publication records, but learner access still depends on the independent delivery classification and actual reader verification. No PDF binaries were uploaded for the nine-book OTL batch or four-book OpenStax batch.

## Import lifecycle correction

The external catalog importer previously inserted publication and edition provenance records with `published` status before the rest of the publication had been verified. Parent Library RLS kept incomplete publications hidden, and source records had no public SELECT policy, but the provenance lifecycle still advanced too early.

The importer now stages both source records as drafts. After the edition and original-document asset have been promoted and verified, it validates and promotes the source records, then publishes the publication as the final visibility step. A failed or partial import leaves provenance records in draft. Regression coverage asserts this behavior and checks repeated imports remain idempotent.

## Expansion constraints and next action

Do not equate the 1.1 GB temporary corpus with an import batch. Before any managed upload, choose a small, academically useful, edition-specific subset, confirm redistribution rights and existing storage capacity/cost, and verify the deployed reader can open the source. External delivery should remain an independent test from licensing and acquisition. No paid tier, bulk transfer, or new storage infrastructure was initiated for this audit.

Continue reconciling each verified acquisition to a stable publication/edition record and classify it as one of:

- already present in hosted Library;
- eligible for direct external delivery and browser rendering;
- eligible for managed hosting after an approved cost/storage decision;
- acquired but held with a documented licensing, identity, or delivery blocker.

Only after this reconciliation should the collection count be reported as learner-accessible growth.
