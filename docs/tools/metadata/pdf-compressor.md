---
tool: pdf-compressor
name: "PDF Compressor"
classification: utility
subject: "General"
route: /utilities/pdf-compressor
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-26
---

# PDF Compressor

## 2026-12-16 scoped refinement

- Preserved the loaded PDF document during object-stream optimization and reported actual size change.
- Added an explicit optimization step with responsive file and result cards.
- TypeScript and targeted ESLint checked. Images are not recompressed; output can grow.


## 2026-12-26 scoped refinement

- [Adobe Acrobat Compress PDF](https://www.adobe.com/acrobat/online/compress-pdf.html) — competitive benchmark for size-focused output; retain the original when structural optimization cannot reduce it.
- [pdf-lib](https://github.com/Hopding/pdf-lib) — technical reference for browser-local PDF save; not a full image compression engine.
- Corrected two workflows: offer original unchanged when the structural rewrite grows or matches input; reject signature-invalidating optimization and preserve metadata on ordinary rewrites.
- Existing dependency pdf-lib 1.17.1 (MIT, repository LICENSE.md and src/api/PDFDocument.ts save/load), reuse only through installed API and shared pdfMutation inspection. No new copying/dependencies. Remaining limit: image recompression is unavailable.

Verification: dec26-pdf-workflows.spec.ts covers actual exported bytes and UI workflows; combined browser verification pending. Redaction geometry unit and shared PDF mutation tests passed (8 model cases across three suites). No maturity promotion.

## External references

- [Adobe Acrobat Compress PDF](https://www.adobe.com/acrobat/online/compress-pdf.html)
- [pdf-lib](https://github.com/Hopding/pdf-lib)

## Open-Source Implementations

Existing [pdf-lib v1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1), [MIT license](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md), [PDFDocument implementation](https://github.com/Hopding/pdf-lib/blob/v1.17.1/src/api/PDFDocument.ts) verified at release tag. Direct reuse of installed dependency and shared PDF mutation primitives (no new package or copied upstream source). Continue existing dependency lock and license notices; no fork or new dependency license changes.
