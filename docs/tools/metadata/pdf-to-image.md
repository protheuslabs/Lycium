---
tool: pdf-to-image
name: "PDF to Image"
classification: utility
subject: "General"
route: /utilities/pdf-to-image
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-31
---

# PDF to Image

## 2026-12-16 scoped refinement

- Select specific pages and output resolution instead of silently exporting only the first 20 pages. PNGs are generated locally using the existing PDF.js worker.
- Added responsive settings and preview cards with pixel dimensions and individual downloads.
- Limits: 100 MiB input, 20 pages per batch, and bounded canvas pixel counts. TypeScript and targeted ESLint checked; full browser PDF export remains unverified.


## 2026-12-26 scoped refinement

- [Smallpdf PDF to Image](https://smallpdf.com/blog/pdf2jpg) — competitive benchmark: individual exports or all pages in a ZIP.
- [PDF.js](https://mozilla.github.io/pdf.js/) — technical reference for rendering individual pages on canvas.
- Added all rendered pages ZIP export with actual PNG bytes and deterministic page names; invalidated previous previews on document replacement, render request or changed options to avoid exporting stale content.
- Existing pdfjs-dist 6.2.108 rendering and fflate 0.8.3 ZIP APIs reused. PDF.js Apache-2.0, repository LICENSE; fflate MIT, repository LICENSE. No copied code/dependencies. Existing page and pixel caps retained.

Verification: dec26-pdf-workflows.spec.ts covers actual exported bytes and UI workflows; combined browser verification pending. Redaction geometry unit and shared PDF mutation tests passed (8 model cases across three suites). No maturity promotion.

## External references

- [Adobe Acrobat PDF to JPG](https://www.adobe.com/acrobat/online/pdf-to-jpg.html) — **documentation reference, reviewed 2026-12-28.** competitive reference for exporting PDF pages as images. Compare page selection and download clarity.

- [Smallpdf PDF to Image](https://smallpdf.com/blog/pdf2jpg)
- [PDF.js](https://mozilla.github.io/pdf.js/)

- [iLovePDF PDF to JPG](https://www.ilovepdf.com/pdf_to_jpg) — **competitive; reviewed 2026-12-27.** Separates rasterizing pages and extracting embedded images; avoid implying those are identical operations.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.


## 2026-12-31 scoped refinement

- Reference coverage reviewed against existing tier floor; existing references sufficient. Adobe Acrobat PDF to JPG and iLovePDF PDF to JPG distinguish page rasterization from extraction. Adopt no source: installed PDF.js rendering and native canvas JPEG encoding already provide required functionality; existing licenses retained.
- Add actual JPEG (90% quality) rendering, correct download names/ZIP entries, white page backgrounds, and format invalidation; last-page shortcut avoids typing long ranges. Browser regression checks JPEG magic bytes and ZIP names, quick last-page render and switch back to PNG. Raster resolution limits unchanged; embedded image extraction is not implemented.
- Acceptance: e2e/dec31-media.spec.ts; combined hosted/browser verification pending, no maturity promotion.
