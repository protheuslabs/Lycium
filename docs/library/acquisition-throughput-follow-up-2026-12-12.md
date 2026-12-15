# Library Acquisition Throughput Follow-up

## Managed import checkpoint

The already prepared, rights-cleared import batch contains three publications, three editions, three content nodes, and three local PDF assets totaling 8,730,611 bytes. The batch remains within the previously authorized 25,000,000-byte additional-storage cap. Its existing local importer dry-run passed.

No production import was run in this follow-up. A read-only query of the connected production Supabase project confirms 63 published publications and six objects in `library-public` totaling 42,589,601 bytes. The 8,730,611-byte batch projects to 51,320,212 bytes total, leaving 16,269,389 bytes of the authorized 25 MB additional-storage budget. The actual post-import count remains unmeasured; 66 is the expected total only if all three new records import successfully.

The import workflow is main-only, and PR #14 still has failed `code-size` and `web-and-contracts` checks. PRs #5 and #13 contain overlapping CI repairs; they were not duplicated or bypassed. Therefore no production writes or post-import storage delta have occurred.

The managed import workflow now has a pre-upload projection gate. It uses the merged manifest's `sourceArtifactBytes`, measures the current `library-public` bucket, and rejects the batch if current usage plus projected document bytes exceeds the fixed baseline plus the authorized 25 MB cap. A focused unit test covers an in-budget projection, an over-budget projection, and invalid negative input. The gate runs before importer dry-run and apply steps.

## Existing-candidate processing

A bounded retry of five existing OTL candidates ran with the deployed Lycium origin and short bounded network probes:

| Result | Count | Notes |
| --- | ---: | --- |
| Processed | 5 | Existing OTL queue records; no new provider batch was harvested. |
| Marked eligible | 1 | OTL candidate 86, *Fundamentals of Compressible Flow Mechanics*, resolves to Zenodo record 18217916 with exact CC BY 4.0 document evidence and verified PDF delivery. |
| Incremental eligible publications | 0 | Candidate 86 is already present in the prepared three-publication managed batch; it is not a new acquisition. |
| Held for rights review | 4 | OTL candidates 318, 85, 38, and 394 still lack sufficient exact-edition/document rights evidence. |
| Imported | 0 | Processing does not publish or import records. |

This confirms the OTL-to-Zenodo resolution path and also shows why duplicate reconciliation must precede yield reporting. It does not materially increase the 63-book catalog.

## Provider assessment

- **Open Book Publishers:** OBP's official materials identify Thoth as its open metadata management and dissemination system and point to API/export access. Its library metadata page reports a complete catalog set of 501 records as of 24 September 2026 and a 13-record recent-title delta. This is a promising structured discovery path, but candidate documents still need exact edition, license, file, delivery, and duplicate checks. Sources: https://www.openbookpublishers.com/open-software/open-metadata and https://www.openbookpublishers.com/libraries/marc-records.
- **BCcampus:** The Open Collection is a curated source, and its guidance calls for checking each book's metadata/license. The BCcampus publishing style guide says CC BY 4.0 is its standard for BCcampus-published books but explicitly allows exceptions. The research performed here did not establish an official bulk API/feed. Treat its catalog as a promising bounded candidate source, not as a blanket license grant. Sources: https://collection.bccampus.ca/about/, https://open.bccampus.ca/help/, and https://opentextbc.ca/publishingstyleguide/chapter/metadata-and-book-info/.

## Current blockers and next execution boundary

1. Wait for or coordinate the shared CI repairs in PRs #5 and #13; PR #14 must pass the ordinary code-size and web-and-contracts gates before merge.
2. After normal merge to main, run the existing authorized three-publication main workflow, then independently verify production counts, storage delta, browser rendering/page navigation, attribution, and persistence.
3. Reconcile existing publication IDs before treating any processor-eligible candidate as incremental growth.
4. Continue bounded OTL/Zenodo and structured-provider processing only when it has a concrete exact-edition evidence path; do not return to discovery-only batches.
