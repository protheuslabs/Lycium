# Library acquisition batch — 2026-12-11

## Reusable 500-record discovery batch

The Open Textbook Library provider adapter was run with a bounded request of 500 records. The resulting machine-readable export is `scripts/library/candidate-batches/otl-500-2026-12-11.json`.

| Provider license label | Candidates | Decision at discovery stage |
| --- | ---: | --- |
| Attribution-NonCommercial-ShareAlike | 217 | Exclude from commercial redistribution unless separate permission is documented |
| Attribution | 117 | Verify exact version and edition-specific rights before import |
| Attribution-ShareAlike | 67 | Verify exact version, attribution, and share-alike obligations |
| Attribution-NonCommercial | 47 | Exclude from commercial redistribution unless separate permission is documented |
| Attribution-NonCommercial-NoDerivs | 42 | Exclude from commercial redistribution unless separate permission is documented |
| Free Documentation License (GNU) | 8 | Manual license compatibility review |
| Attribution-NoDerivs | 1 | Exclude from adaptation; do not assume broader downstream rights |
| No Rights Reserved | 1 | Verify public-domain dedication and exact edition |

These are **discovery counts**, not cleared books or successful acquisitions. The provider feed frequently supplies a catalog/reader landing page in its PDF-format field rather than a stable PDF. Exact license-version evidence and deployed-browser delivery checks remain independent gates. The existing provider screen reports no candidates automatically eligible for import at this stage; no candidate is promoted based solely on the catalog's short license label.

The 500 records break down into 349 PDF-format entries that are landing pages, 130 marked `probe_required`, and 21 with no PDF-format entry. Of the 193 records whose short license label is potentially compatible with redistribution, 144 still point to landing pages, 39 have a PDF URL to probe, and 10 have no PDF-format entry. The production catalog already contains 43 published IDs in the `otl-*` namespace; an import pass must reconcile provider IDs, ISBNs, normalized titles, and edition fingerprints rather than importing the discovery batch as-is.

## Managed-copy authorization and verification

*Introduction to Philosophy: Logic* (Rebus Community, 2020) is an approved small managed-copy candidate. The publisher's edition-specific licensing page states CC BY 4.0 except where otherwise noted and provides verbatim attribution. The BCcampus record independently identifies the 2020 undergraduate publication, CC BY 4.0, redistribution, adaptation, and commercial use. See the [publisher license and attribution](https://press.rebus.community/intro-to-phil-logic/back-matter/licensing-and-attribution-information/) and the [BCcampus edition record](https://collection.bccampus.ca/textbook/kTryAACx/).

The acquired PDF is 1,163,668 bytes (103 pages), SHA-256 `e28dd5b0e2c46a05972a62135d25c3019b4222e6819268a31673fb69f7077dea`. The source server honors byte ranges but does not expose the response to Lycium's browser origin; the Ontario mirror also lacks the needed CORS behavior. The book should therefore use managed PDF.js delivery rather than remain an external-only record.

The repository now contains a constrained acquisition config, a reusable HTTPS/redirect/size/hash/PDF verification and `library-v1` manifest-preparation script, and a manually gated, main-only workflow that reuses the existing importer and Supabase secret. The workflow caps the source at 25,000,000 bytes, uses no arbitrary user-provided URL, performs a dry-run before `--apply`, and commits no PDF binary. It must run only after this change is merged to `main`; the current feature branch cannot access the production import secret through the main-only production workflow.

## Storage and publication status

Production inventory was queried after preparation: 63 published publications, 68 published editions, 2 publications with a managed-storage asset, and 60 publications with at least one external asset URL. These delivery counts can overlap and one publication currently has neither classification; do not add them as if they were mutually exclusive. The `library-public` bucket has 6 objects totaling 42,589,601 bytes.

Supabase correctly rejected the earlier unauthenticated write under the existing object policy, and the follow-up inventory confirmed no object was created. Thus managed storage increased by **0 bytes** during that attempt. The new workflow is the authorized path to import this edition; do not weaken storage RLS to bypass it. The workflow measures actual bucket bytes before and after import and enforces the 25,000,000-byte aggregate growth ceiling against the recorded baseline. Until that gated workflow runs successfully, production remains at 63 publications and 42,589,601 managed bytes.

## OpenStax edition discrepancy

Keep the University Physics Volume 1 candidate in review. The current edition's attribution page reports CC BY-NC-SA and restrictions on generative-AI use, while an older indexed PDF reports different terms and its endpoint returned HTTP 403. Rights from one edition must not be applied to another.
