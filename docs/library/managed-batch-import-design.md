# Approved Managed Import Batches

## Goal

Replace publication-by-publication workflow choices with one reusable, reviewed batch manifest while keeping authorization, rights evidence, integrity checks, and storage limits explicit.

## Proposed flow

1. Acquisition processing emits candidate records and evidence, but cannot authorize publication.
2. A human-reviewed batch manifest pins exact publication and edition IDs, source records, license evidence, document URLs, SHA-256, byte size, page count, and delivery classification.
3. The reviewer approves the manifest digest and a fixed maximum additional-storage budget. The workflow accepts only a manifest committed in the repository or an immutable CI artifact tied to a reviewed commit; it never accepts arbitrary URLs or unreviewed candidate IDs.
4. A main-branch workflow verifies the approval token, manifest digest, rights evidence, source artifact hashes, and all required files before any write.
5. It reads current bucket usage and checks `current bytes + all batch document bytes` against the previously authorized aggregate cap before uploading anything.
6. The importer stages or uploads idempotently, validates every response and stored object, then makes all database records public only after the full batch passes. Partial failures remain unpublished and resumable.
7. A post-import check records actual storage delta, publication/edition/asset/source-record counts, and reader verification results.

## Manifest contract

The existing publication/edition/source records remain the canonical content contract. The batch envelope should add only orchestration fields:

- `batchId`, `createdAt`, and `manifestVersion`.
- Exact publication and edition IDs, with edition-specific rights and provenance retained in the records.
- Per-document expected SHA-256, size, page count, and verified source artifact reference.
- `approvedBy`, approval timestamp, approved commit or artifact digest, and maximum additional storage bytes.
- Idempotency key per edition and an execution ledger with staged, uploaded, verified, published, or failed status.

Do not accept a manually assigned candidate status as verification evidence. The manifest must carry the evidence references and exact document identity needed to reproduce eligibility checks.

## Safety and recovery

- The workflow remains main-branch-only and uses the existing protected environment approval.
- No service-plan upgrades or implicit budget resets are allowed.
- Storage projection and local artifact validation happen before the first upload.
- Repeated execution uses stable IDs and idempotency keys; already verified objects are reconciled rather than duplicated.
- Publication visibility changes only after all batch writes and response checks succeed. Recovery can resume from the ledger without exposing a partial batch.
- A batch exceeding its approved size, changing its digest, missing a source artifact, or lacking exact-edition rights evidence fails closed.

## Migration

The current workflow can retain its existing prepared manifests while moving from a fixed publication choice list to a single `approved manifest` input. This should be implemented only after CI repairs land and the three-book import completes through the current authorized main workflow. The generalized workflow must not weaken that first production checkpoint.

## Provider notes

- Open Book Publishers says its catalog metadata is maintained through Thoth and exposes open metadata/API/export formats: https://www.openbookpublishers.com/open-software/open-metadata and https://thoth.pub/.
- BCcampus documents its Open Collection and says book records should be checked individually for license terms; its publishing guide describes CC BY 4.0 as the standard for BCcampus-published books, with exceptions: https://collection.bccampus.ca/about/ and https://open.bccampus.ca/help/.
- Catalog membership or a provider-wide default is not a substitute for exact edition-level license evidence.
