---
tool: barcode-generator
name: "Barcode Generator"
classification: utility
subject: "General"
route: /utilities/barcode-generator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-29
---

# Barcode Generator

## Purpose and users

Create Code 39 barcodes from supported text for download and printing.

## 2026-12-15 scoped refinement

Added PNG export alongside SVG, with a high-resolution canvas render; export errors are shown inline. Improved the preview's bounded horizontal scrolling and responsive controls. Symbology remains Code 39 with the displayed character limits.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.


## External references

- [TEC-IT barcode generator](https://barcode.tec-it.com/en) (competitive; first-party page reviewed 2026-12-27, not executed). Offers explicit symbology and whitespace/sequence controls; consider symbology-specific validation and a visible quiet-zone preview. Reference only; service output has noncommercial restrictions.

- [DENSO barcode technical overview](https://www.denso-wave.com/en/adcd/fundamental/barcode/barcode/) (standard/workflow reference): identifies the Code 39 repertoire and scanner margins. [IDAutomation barcode properties](https://www.barcodefaq.com/barcode-properties/) (technical reference): linear quiet zone 10× narrow bar. [JsBarcode](https://github.com/lindell/JsBarcode) (implementation benchmark): customizable browser SVG/Canvas Code 39.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Code 39 used a trimmed, uppercased input, silently changing significant spaces and non-ASCII characters such as ß. Preserve ASCII spaces and reject non-representable characters; require a 20 px quiet zone for the 2 px narrow bar (10×).
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

JsBarcode pinned [fbe17cb](https://github.com/lindell/JsBarcode/tree/fbe17cbff898ae6a4797b4489bd66034d2ae8e7e), [MIT license](https://github.com/lindell/JsBarcode/blob/fbe17cbff898ae6a4797b4489bd66034d2ae8e7e/MIT-LICENSE.txt), [Code39 implementation](https://github.com/lindell/JsBarcode/blob/fbe17cbff898ae6a4797b4489bd66034d2ae8e7e/src/barcodes/CODE39/index.js). Reference only; browser compatible, no code imported or dependency obligations incurred. Maintain the scoped encoder and tested export; multi-symbology adoption remains a separate decision.


## 2026-12-29 scoped workflow pass

Existing JsBarcode MIT reference and Code 39 model retained: exported SVG now carries the XML namespace, so standalone image readers can render it and PNG conversion can decode it. SVG object URL remains valid until the download starts. No new library; physical barcode scanner verification remains pending.

Verification: related model suite passed (15 tests across QR, checksum, redaction, and Code 39); dec29-media.spec.ts added for representative UI/download, pointer and error paths. Browser and deployment verification pending; no score or maturity promotion.
