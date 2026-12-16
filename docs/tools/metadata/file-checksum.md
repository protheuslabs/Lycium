---
tool: file-checksum
name: "File Checksum Calculator"
classification: utility
subject: "General"
route: /utilities/file-checksum
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
---

# File Checksum Calculator

## Purpose and users

Compute local SHA-256, SHA-512, and legacy SHA-1 digests and compare a supplied SHA-256.

## External references

- [MDN: SubtleCrypto.digest()](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) — native browser digest API used for local checksums. It accepts the file bytes as a whole buffer, which informs the current 64 MiB cap; this utility does not claim streaming hashes.

## 2026-12-15 scoped refinement

Added a downloadable JSON manifest containing the filename, byte size, and all calculated digests. Reworked digest rows and expected-hash comparison into a responsive, readable layout. Processing remains browser-local with the existing 64 MiB bound.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added local verification from Lycium's JSON digest manifest and common single-file SHA-256 sidecars, so the expected digest can be loaded without manual copy/paste. The file picker is now a prominent keyboard-accessible drag-and-drop target. Hashing remains local with the existing 64 MiB bound.
- Verification: three model tests, TypeScript, targeted ESLint, and six desktop/mobile Chromium cases passed. The drop target was visually inspected at desktop size.

## Next review

Evaluate a streaming hash path for files larger than the existing 64 MiB bound only if a maintained browser-compatible implementation can be integrated without duplicating cryptographic primitives. Keep SHA-1 labeled legacy-only.
