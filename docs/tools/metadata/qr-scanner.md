---
tool: qr-scanner
name: "QR Code Scanner"
classification: utility
subject: "General"
route: /utilities/qr-scanner
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# QR Code Scanner

## Purpose and users

Decode QR codes from user-selected image files using the browser's BarcodeDetector API where supported.

## 2026-12-15 scoped refinement

Added image MIME and 20 MB checks, a scanning state, safe bitmap release, copy error handling, and decoded-text download. Refined upload/result cards for narrow layouts. Browser API support remains platform-dependent; this change does not add a third-party decoding fallback.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added image drag/drop and display distinct decoded payloads in separate cards with per-code copy and download actions. Multiline payloads remain intact.
- Refined the upload surface and result hierarchy for compact layouts. Native BarcodeDetector support remains required.
- TypeScript and targeted ESLint passed; the local page layout was inspected. No automated tests or hardware scan verification were run.
