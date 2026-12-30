---
tool: qr-scanner
name: "QR Code Scanner"
classification: utility
subject: "General"
route: /utilities/qr-scanner
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-30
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

## External references (reviewed 2026-12-26)

- [Web QR](https://webqr.com/) — competitive scanner reference; dedicated scan/create modes; direct scan is the relevant workflow, live decoding not exercised.
- [goQR reader API](https://goqr.me/api/doc/read-qr-code/) — workflow benchmark, supports uploaded files but performs server-side processing and documents first-code-only behavior. Keep Lycium local and preserve multiple results.
- [MDN ClipboardEvent](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardEvent/clipboardData) — technical reference for pasted DataTransfer items.

## Open-Source Implementations

- [ZXing Browser](https://github.com/zxing-js/browser), package metadata 0.2.1, README BrowserCodeReader image and video methods, [MIT license](https://github.com/zxing-js/browser/blob/master/LICENSE) requires retaining notices if distributed. Dependency library licensing separately needs review (QR reader source Apache 2.0). Reference only; no code/dependency adopted, native detector remains. Consider separately for genuine cross-browser decoding after license/size/compatibility assessment.

## 2026-12-26 workflow pass

Pasted image files are accepted when focus is within the scanner (e.g., file input). Clear removes results/errors and cancel invalidates a pending detector promise, allowing another image without stale results returning. Browser fixture simulates native detection (not real decoding or hardware scanning); actual clipboard event and result rendering are covered. Browser BarcodeDetector support remains required.

## External references

- [Web QR](https://webqr.com/)
- [goQR reader API](https://goqr.me/api/doc/read-qr-code/)
- [MDN ClipboardEvent](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardEvent/clipboardData)
- [ZXing Browser](https://github.com/zxing-js/browser)


## 2026-12-30 scoped workflow refinement

Existing Web QR and native detector references support controlled local image input. Reject oversized decoded images before native detection (32 megapixels or 32,767 per side), and advertise the cap alongside byte limit. Browser fixture verifies the detector is never invoked for excessive dimensions; actual platform detector support remains unchanged. Verification: regression cases added; shared run pending. No maturity promotion.
