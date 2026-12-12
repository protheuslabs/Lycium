# Library acquisition resolution report - 2026-12-12

## Outcome

This pass moved two existing acquisitions and two queue candidates through real evidence checks. No production database write was performed. The published collection therefore remains at 63 publications until the authorized main-branch import workflow is run.

| Publication | Evidence and disposition |
| --- | --- |
| Introduction to Philosophy: Logic | Reused the existing PDF and exact CC BY 4.0 evidence; SHA-256 `e28dd5b0e2c46a05972a62135d25c3019b4222e6819268a31673fb69f7077dea`, 1,163,668 bytes, 103 pages. Existing managed import preparation and importer dry-run pass. Direct browser delivery is not reliable, so use the authorized managed import workflow. |
| Service Design Capabilities | Reused the existing OAPEN PDF and book-level CC BY 4.0 evidence; SHA-256 `66009d832167ed11ca6a758a95b7fdc738e22a8d6a375a62cee4712999a90e51`, 2,335,510 bytes, 99 pages. Hold for a human review of the publication's third-party credit-line exclusions; that review is explicitly not recorded as complete. |
| Fundamentals of Compressible Fluid Mechanics | Resolved OTL candidate 86 through Zenodo record `18217916`. Zenodo identifies the edition as CC BY 4.0 and supplies the PDF file key, size, and MD5. The PDF was acquired and independently parsed: 6,542,678 bytes, 521 pages, MD5 `cae869079fcc60e35da5f15c95469542`, SHA-256 `c22a282bc397a216956b7d5f90d5f84c19291aaf92dda42769cc963c47a24695`. The managed import manifest passed `import_to_supabase.mjs --dry-run`. |
| How to Think Like a Computer Scientist: Learning with Python | Resolved OTL candidate 80 from its authoritative catalog page. The page links the exact CC BY 4.0 URI for the listed 2008 PDF. The file was acquired and parsed: 1,024,265 bytes, 280 pages, SHA-256 `19ec37dde818a4330b7391a8506208826233a08ac70ba6dbbde440a9e844bbd7`. Its host blocks deployed-origin CORS, so it is managed-delivery-only. |

The OTL catalog title says “Fundamentals of Compressible Flow Mechanics,” while the authoritative Zenodo record says “Fundamentals of Compressible Fluid Mechanics.” The import configuration uses the Zenodo edition title and preserves the OTL catalog URL as alternate provenance rather than silently merging the titles.

## Delivery findings

- Zenodo's record API `/content` endpoint returned a valid ranged response but HTTP 406 to an ordinary full-file request.
- The official record download URL, `https://zenodo.org/records/18217916/files/gasDynamics.pdf?download=1`, returned the full, checksum-matching PDF.
- With the deployed origin `https://protheuslabs.github.io`, the download endpoint returned HTTP 206 for a range probe but exposed neither CORS permission nor `Content-Range`. It is not browser-readable through PDF.js. The candidate is therefore managed-delivery-only, not externally browser-readable.
- Green Tea Press likewise returned a valid PDF to the acquisition service but no CORS permission for the deployed Lycium origin. The 1.02 MB Python textbook therefore also needs managed delivery.
- OTL candidate 54 was not auto-cleared: its provider label says Attribution-ShareAlike while its page exposes CC BY 4.0. The mismatch remains in review rather than being guessed away.
- OTL candidate 85's Zenodo record independently identifies `gpl-3.0-or-later`, conflicting with OTL's generic GNU Free Documentation License label. Its PDF can be resolved, but rights stay unverified and it is not eligible.
- A bounded post-cooldown OAPEN probe of Service Design Capabilities timed out after 15 seconds with zero bytes. No further OAPEN retries were made in this pass.
- The candidate processor's `eligible_for_import` state now requires exact rights, bounded delivery evidence, and complete independent PDF validation. A generic temporary download is no longer mislabeled as managed storage; that classification belongs to the importer that verifies persistent storage consumption.

## Import status

The existing Rebus managed-acquisition manifest was re-prepared from its already acquired artifact. The Zenodo publication and Python book were prepared through the existing `make_manifest` contract. The combined batch passed `import_to_supabase.mjs --dry-run`: three publications, three editions, three content nodes, and three local assets. The assets total 8,730,611 bytes, below the fixed 25 MB aggregate authorization. The ready manifest is tracked at `docs/library/eligible-imports-managed-batch-2026-12-12.json`; the PDFs remain outside Git. The dry-run was non-mutating.

No binary was added to Git. The verified OTL PDFs and import-ready bundles remain in local temporary storage at `/tmp/oapen-gas-dynamics-ready/`, `/tmp/lycium-zenodo-gas-dynamics.pdf`, and `/tmp/otl-python-import-ready/`. Managed acquisition configurations are tracked separately from document binaries.

Production publication is still gated on the repository's main-branch workflow and normal CI. A dispatch of the existing Rebus workflow failed before checkout or any storage/database operation because `pnpm/action-setup` requested 10.6.5 while the root `packageManager` pins 10.0.0. The workflow correction in this branch aligns the action with the root pin, adds explicit allowlisted options for each verified acquisition, and supports the combined three-book batch using the exact phrase `IMPORT-VERIFIED-MANAGED-BATCH-2026-12-12`. No production write occurred; storage remains unchanged. Do not report these three import-ready records as published until the corrected production importer confirms database writes and the learner reader confirms actual rendering.

## Processor changes

- Added narrow OTL resolvers for versioned license links on the authoritative catalog page and Zenodo file metadata; these do not infer rights from title keywords.
- Bound the license URI to the resolved file record and retained the source landing page and metadata URL as provenance.
- Supports CC BY, CC BY-SA, and CC0 versions from 1.0 through 4.0; noncommercial, no-derivatives, missing, and ambiguous rights remain in review.
- Added an explicit `--retry-review` path so candidates can be reprocessed after metadata or evidence is corrected.
- Default CORS origin is the deployed Lycium Pages origin.
- Independent full-file validation checks PDF signature, parser acceptance, page count, exact size, and provider checksum before eligibility.
- Managed storage is governed by the authorized managed-import workflow's actual-storage check and aggregate cap, not a per-process counter that resets on each processor run.

## Verification

- `python3 -m unittest scripts.library.test_acquisition_processor scripts.library.test_acquisition_pipeline`: 29 tests passed.
- Zenodo record resolution and complete file retrieval were performed against the live provider.
- Managed importer dry-run passed for the new Zenodo OTL publication; the Python acquisition config is allowlisted in the guarded workflow.
- Production writes, production storage usage, and reader rendering were not verified in this pass.

## Integration blockers

- The import workflow fix must pass the repository's normal CI and merge before it can be dispatched again; production workflow guards remain main-only. PR #14's API, worker, and source-index checks passed; both web-and-contracts and code-size jobs failed on the unrelated blockers below.
- Dot's PR #5 remains conflicting, and PR #13 is the active CI repair. This acquisition branch does not copy or replace Dot's UI/test changes.
- PR #14's CI reports seven over-limit files: Library CSS (1,179), Notebook Studio (893), Pomodoro CSS (751), Library workspace (743), Code Playground (582), Flashcards CSS (564), and Speech Studio session hook (513). These are covered by Dot's open LOC repair; this PR does not duplicate it.
- PR #14's web typecheck is blocked by `ExamPrepLibrary.tsx` treating `active` as possibly null; Dot's PR #13 addresses the active exam sampler path. This PR does not duplicate that fix.
- The `pnpm check:loc` wrapper failed local dependency setup because build scripts are not approved in this environment. Running `node scripts/check-loc.mjs` directly confirms the over-limit paths above. No LOC limit was weakened.
