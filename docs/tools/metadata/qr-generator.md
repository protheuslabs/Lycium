---
tool: qr-generator
name: "QR Code and Card Generator"
classification: utility
subject: "Study & Teaching"
route: /utilities/qr-generator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2027-01-02
---

# QR Code and Card Generator

## Purpose and users

Creates clean offline SVG and PNG QR codes for URLs, campus club links, Wi-Fi cards, and email prompts with customizable error correction and live WCAG contrast validation.

## External references

- [ZXing barcode contents](https://github.com/zxing/zxing/wiki/Barcode-Contents) (technical workflow): literal escaped SSID and hidden-network flag. [DENSO auto-ID guide](https://www.denso-wave.com/fsys/en/adcd/download/category/catalog/autoid_products/2022_05.pdf#page=45) (technical standard reference): four-cell QR margin.

- [uqr](https://github.com/unjs/uqr) — Zero-dependency universal MIT QR encoder generating boolean module matrices and SVG output.

- [goQR](https://goqr.me/?app=1) — **competitive; reviewed 2026-12-27.** Generated QR image download and embedding links; make output format and copy/download actions clear.
- [QR Code Generator](https://www.qr-code-generator.com/solutions/wifi-qr-code/) — **competitive; reviewed 2026-12-27.** Wi-Fi QR type; clearly expose required SSID/security fields without remote tracking.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Implemented payload escaping and QR generation in `apps/lycium-web/src/components/Utilities/qrGeneratorModel.ts`.
- Reuses `computeContrast` from `colorContrastModel.ts` to warn when custom foreground/background colors drop below scannable contrast thresholds (`4.5:1`).

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/qrGeneratorModel.test.ts`

## Next review

Verify PNG download, SVG scaling, and mobile QR readability in live Chromium.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Wi-Fi SSID was trimmed and the model's hidden flag had no UI; preserve the exact network name and expose hidden selection, conceal password while typing. Use four clear modules for QR SVG and PNG, rather than two. Browser acceptance also exposed a zero-width QR SVG in the shrink-to-fit card; explicitly size the square preview and give it a semantic image label without changing exported SVG.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Retain existing direct dependency uqr 0.1.3 from lockfile; installed MIT license checked (Project Nayuki and Anthony Fu), no dependencies in lockfile; use existing encode/renderSVG API, no copied code or new package. Device scanning is not yet independently verified.


## 2026-12-29 scoped workflow pass

Existing goQR/Wi-Fi benchmark and installed MIT uqr 0.1.3 retained: add optional email message (encoded with CRLF, escaped subject/body) and reject malformed multi-recipient or query-injected addresses before generating. No new dependency; actual phone email-app handoff remains unverified.

Verification: related model suite passed (15 tests across QR, checksum, redaction, and Code 39); dec29-media.spec.ts added for representative UI/download, pointer and error paths. Browser and deployment verification pending; no score or maturity promotion.

## 2027-01-02 scoped workflow pass

Existing goQR, QR Code Generator Wi-Fi and ZXing content references retained for payload and download workflows. The installed uqr 0.1.3 license (MIT Project Nayuki / Anthony Fu) was reviewed again; package's existing dist/index.mjs encode/renderSVG and lockfile remain unchanged; no dependencies, source copies or remote generation.
- Functional workflow: multiline plain text can be entered in the QR field; an explicit option preserves leading and trailing whitespace for exact text, while existing default URL trimming remains intact.
- Interoperability: choose an integer-module PNG raster size with live exact pixel dimensions (compact to print); maintain sharp square modules and existing quiet zones, and keep the same SVG symbol. Changes clear previous download status.
- Model tests cover exact text and bounded integer raster dimensions. Browser tests compare actual exported SVG to the selected payload encoding and PNG header's actual dimensions. Scoped models passed; browser, camera scanning and deployment confirmation pending. Mobile physical camera scanning not independently evaluated; no score change.
