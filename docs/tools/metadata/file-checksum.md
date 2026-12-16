---
tool: file-checksum
name: "File Checksum Calculator"
classification: utility
subject: "General"
route: /utilities/file-checksum
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# File Checksum Calculator

## Purpose and users

Compute local SHA-256, SHA-512, and legacy SHA-1 digests and compare a supplied SHA-256.

## 2026-12-15 scoped refinement

Added a downloadable JSON manifest containing the filename, byte size, and all calculated digests. Reworked digest rows and expected-hash comparison into a responsive, readable layout. Processing remains browser-local with the existing 64 MiB bound.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
