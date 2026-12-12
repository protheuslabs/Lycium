# Library acquisition resolution report - 2026-12-12

## Outcome

This pass moved two existing acquisitions and one queue candidate through real evidence checks. No production database write was performed. The published collection therefore remains at 63 publications until the authorized main-branch import workflow is run.

| Publication | Evidence and disposition |
| --- | --- |
| Introduction to Philosophy: Logic | Reused the existing PDF and exact CC BY 4.0 evidence; SHA-256 `e28dd5b0e2c46a05972a62135d25c3019b4222e6819268a31673fb69f7077dea`, 1,163,668 bytes, 103 pages. Existing managed import preparation and importer dry-run pass. Direct browser delivery is not reliable, so use the authorized managed import workflow. |
| Service Design Capabilities | Reused the existing OAPEN PDF and book-level CC BY 4.0 evidence; SHA-256 `66009d832167ed11ca6a758a95b7fdc738e22a8d6a375a62cee4712999a90e51`, 2,335,510 bytes, 99 pages. Hold for a human review of the publication's third-party credit-line exclusions; that review is explicitly not recorded as complete. |
| Fundamentals of Compressible Fluid Mechanics | Resolved OTL candidate 86 through Zenodo record `18217916`. Zenodo identifies the edition as CC BY 4.0 and supplies the PDF file key, size, and MD5. The PDF was acquired and independently parsed: 6,542,678 bytes, 521 pages, MD5 `cae869079fcc60e35da5f15c95469542`, SHA-256 `c22a282bc397a216956b7d5f90d5f84c19291aaf92dda42769cc963c47a24695`. The managed import manifest passed `import_to_supabase.mjs --dry-run`. |

The OTL catalog title says “Fundamentals of Compressible Flow Mechanics,” while the authoritative Zenodo record says “Fundamentals of Compressible Fluid Mechanics.” The import configuration uses the Zenodo edition title and preserves the OTL catalog URL as alternate provenance rather than silently merging the titles.

## Delivery findings

- Zenodo's record API `/content` endpoint returned a valid ranged response but HTTP 406 to an ordinary full-file request.
- The official record download URL, `https://zenodo.org/records/18217916/files/gasDynamics.pdf?download=1`, returned the full, checksum-matching PDF.
- With the deployed origin `https://protheuslabs.github.io`, the download endpoint returned HTTP 206 for a range probe but exposed neither CORS permission nor `Content-Range`. It is not browser-readable through PDF.js. The candidate is therefore managed-delivery-only, not externally browser-readable.
- A bounded post-cooldown OAPEN probe of Service Design Capabilities timed out after 15 seconds with zero bytes. No further OAPEN retries were made in this pass.
- The candidate processor's `eligible_for_import` state now requires exact rights, bounded delivery evidence, and complete independent PDF validation. A generic temporary download is no longer mislabeled as managed storage; that classification belongs to the importer that verifies persistent storage consumption.

## Import status

The existing Rebus managed-acquisition manifest was re-prepared from its already acquired artifact and passed the authorized importer dry-run. The new Zenodo publication was prepared using the existing `make_manifest` contract and passed the same importer dry-run: one publication, one edition, one content node, and one local asset. Both dry-runs were non-mutating.

No binary was added to Git. The verified OTL PDF and the import-ready bundle remain in local temporary storage at `/tmp/oapen-gas-dynamics-ready/` for the next authorized import run. The managed acquisition configuration is committed separately from the document binary.

Production publication is still gated on the repository's main-branch workflow and normal CI. A dispatch of the existing Rebus workflow failed before checkout or any storage/database operation because `pnpm/action-setup` requested 10.6.5 while the root `packageManager` pins 10.0.0. The workflow correction in this branch aligns the action with the root pin and adds an explicit allowlisted option for the verified OTL managed copy. No production write occurred; storage remains unchanged. Do not report these two import-ready records as published until the corrected production importer confirms database writes and the learner reader confirms actual rendering.

## Processor changes

- Added a narrow OTL-to-Zenodo resolver using Zenodo's authoritative record API, not title/keyword inference.
- Bound the license URI to the resolved file record and retained the source landing page and metadata URL as provenance.
- Supports CC BY, CC BY-SA, and CC0 versions from 1.0 through 4.0; noncommercial, no-derivatives, missing, and ambiguous rights remain in review.
- Added an explicit `--retry-review` path so candidates can be reprocessed after metadata or evidence is corrected.
- Default CORS origin is the deployed Lycium Pages origin.
- Independent full-file validation checks PDF signature, parser acceptance, page count, exact size, and provider checksum before eligibility.
- Managed storage is governed by the authorized managed-import workflow's actual-storage check and aggregate cap, not a per-process counter that resets on each processor run.

## Verification

- `python3 -m unittest scripts.library.test_acquisition_processor scripts.library.test_acquisition_pipeline`: 26 tests passed.
- Zenodo record resolution and complete file retrieval were performed against the live provider.
- Managed importer dry-run passed for the new OTL publication.
- Production writes, production storage usage, and reader rendering were not verified in this pass.

## Integration blockers

- The import workflow fix must pass the repository's normal CI and merge before it can be dispatched again; production workflow guards remain main-only.
- Dot's PR #5 remains conflicting, and PR #13 is the active CI repair. This acquisition branch does not copy or replace Dot's UI/test changes.
- `node scripts/check-loc.mjs` still reports four unrelated over-limit files: Notebook Studio (893 lines), Code Playground (582), 3D Studio model (526), and Speech Studio session hook (513). The `pnpm check:loc` wrapper also failed during dependency setup because pnpm build scripts are not approved in this environment. No LOC limit was weakened.
