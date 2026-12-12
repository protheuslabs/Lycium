# Lycium Library Hosted Collection Audit

**Audit date:** 2026-12-11  
**Project:** Lycium Supabase (`zajrnesqcvqcyudrhhkf`)  
**Purpose:** Distinguish hosted learner-accessible records from local seed and acquisition files.

## Hosted snapshot

The connected Supabase project was active and healthy during this read-only audit.

| Record type | Hosted count | Notes |
| --- | ---: | --- |
| Publications | 5 | All 5 currently published |
| Editions | 10 | Each publication has a current published edition; some have multiple published historical editions |
| Assets | 23 | Includes non-document assets; an asset row is not necessarily a distinct book |
| Source records | 18 | All 18 have `published` status |
| Original-document assets on current editions | 3 | OpenStax Chemistry (managed), Hefferon Linear Algebra (external), Siefken Linear Algebra (external) |

The five hosted publications are OpenStax Chemistry, LOUIS General Chemistry, Hefferon Linear Algebra, Siefken Linear Algebra for Inquiry-Based Learning, and the MacEwan Open Textbook Authoring Guide. The current editions for LOUIS and MacEwan do not have a joined `original-document` asset in this snapshot; their text/content records may still be readable and should be checked separately before treating them as unavailable.

The public RLS policies require published publication and edition records, and published/public assets with either a managed `library-public` object or an HTTPS external URL. The `source_records` table has RLS enabled but no public SELECT policy in the inspected policy set. Its currently published rows therefore are not directly exposed by that table's public policy. Nevertheless, keeping provenance in draft during an incomplete import gives the lifecycle a safer and more accurate state.

## Local data is not hosted availability

The checked-in public Library manifest contains 2 publications and 7 editions. The verified acquisition record documents 50 acquired, rights-cleared publications, while the temporary acquisition directory currently contains 68 PDF files totaling approximately 1.1 GB. These are three different measurements:

- The checked-in manifest is local seed data.
- The acquisition manifest is research evidence and local acquisition metadata.
- The temporary PDFs are local files, not Library records or learner-accessible hosted documents.

No inference that the 50 titles are hosted, browser-readable, or represented one-to-one by the 68 files is warranted from those counts alone. The current acquisition report records that the 50-book corpus was not imported into Supabase. No bulk upload was attempted during this audit.

## Import lifecycle correction

The external catalog importer previously inserted publication and edition provenance records with `published` status before the rest of the publication had been verified. Parent Library RLS kept incomplete publications hidden, and source records had no public SELECT policy, but the provenance lifecycle still advanced too early.

The importer now stages both source records as drafts. After the edition and original-document asset have been promoted and verified, it validates and promotes the source records, then publishes the publication as the final visibility step. A failed or partial import leaves provenance records in draft. Regression coverage asserts this behavior and checks repeated imports remain idempotent.

## Expansion constraints and next action

Do not equate the 1.1 GB temporary corpus with an import batch. Before any managed upload, choose a small, academically useful, edition-specific subset, confirm redistribution rights and existing storage capacity/cost, and verify the deployed reader can open the source. External delivery should remain an independent test from licensing and acquisition. No paid tier, bulk transfer, or new storage infrastructure was initiated for this audit.

Next, reconcile each verified acquisition to a stable publication/edition record and classify it as one of:

- already present in hosted Library;
- eligible for direct external delivery and browser rendering;
- eligible for managed hosting after an approved cost/storage decision;
- acquired but held with a documented licensing, identity, or delivery blocker.

Only after this reconciliation should the collection count be reported as learner-accessible growth.
