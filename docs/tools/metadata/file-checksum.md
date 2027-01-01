---
tool: file-checksum
name: "File Checksum Calculator"
classification: utility
subject: "General"
route: /utilities/file-checksum
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-29
---

# File Checksum Calculator

## Purpose and users

Compute local SHA-256, SHA-512, and legacy SHA-1 digests and compare a supplied SHA-256.

## External references

- [GNU Coreutils SHA-2 digest manual](https://gnu.org/software/coreutils/manual/coreutils.pdf#page=58) (workflow/technical reference): standard checksums are associated with a particular input file. Existing MDN WebCrypto reference above remains relevant.

- [MDN: SubtleCrypto.digest()](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) — native browser digest API used for local checksums. It accepts the file bytes as a whole buffer, which informs the current 64 MiB cap; this utility does not claim streaming hashes.

- [QuickHash GUI](https://quickhash-gui.org/about-quickhash-gui/) (competitive/workflow, 2026-12-27): supports single-file, multiple-file and file comparison hashing; show clear selected algorithm, matching or mismatching result and per-file identity; desktop product only, no code review.
- [HashCheck Shell Extension](https://code.kliu.org/hashcheck/) (workflow, 2026-12-27): creates and verifies checksums listed in checksum files and displays hashes in file properties; distinguish sidecar parsing from calculated hash and provide explicit verification feedback.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## 2026-12-15 scoped refinement

Added a downloadable JSON manifest containing the filename, byte size, and all calculated digests. Reworked digest rows and expected-hash comparison into a responsive, readable layout. Processing remains browser-local with the existing 64 MiB bound.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added local verification from Lycium's JSON digest manifest and common single-file SHA-256 sidecars, so the expected digest can be loaded without manual copy/paste. The file picker is now a prominent keyboard-accessible drag-and-drop target. Hashing remains local with the existing 64 MiB bound.
- Verification: three model tests, TypeScript, targeted ESLint, and six desktop/mobile Chromium cases passed. The drop target was visually inspected at desktop size.

## Next review

Evaluate a streaming hash path for files larger than the existing 64 MiB bound only if a maintained browser-compatible implementation can be integrated without duplicating cryptographic primitives. Keep SHA-1 labeled legacy-only.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: A slow manifest read could overwrite a newer pasted expected digest or a new file, and there was no manifest size limit. Invalidate stale requests and clear prior selection status, limit manifest reads to 1 MiB before reading; 64 MiB hash input cap unchanged.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Routine correctness fix to browser-local native File.text and SubtleCrypto APIs, no external code or dependency. Preserve single-file manifest semantics.


## 2026-12-29 scoped workflow pass

Existing QuickHash/HashCheck verification workflow: require a well-formed BSD checksum line without trailing fields and clear the previous digest comparison immediately on selecting a new sidecar, including failed imports. Native crypto and file APIs only; no multi-file manifest support.

Verification: related model suite passed (15 tests across QR, checksum, redaction, and Code 39); dec29-media.spec.ts added for representative UI/download, pointer and error paths. Browser and deployment verification pending; no score or maturity promotion.

## 2027-01-01 sidecar compatibility pass

GNU Coreutils and existing HashCheck references support a common multi-file SHA-256 manifest workflow. Previously a multi-line sidecar was rejected; now verify the unique entry matching the selected filename, accepting standard GNU/BSD line formats and rejecting ambiguous/no-match manifests without retaining a previous digest. Single-entry behavior remains available for renamed files. Uses the existing local WebCrypto and File APIs, no dependency or upstream source reuse. Dimensions: functionality and reliability. Model tests passed; jan1-dev.spec.ts verifies matching and ambiguous imports. Browser/deployment pending. Next: consider support for escaped Coreutils paths only with format evidence; no score or maturity promotion.
