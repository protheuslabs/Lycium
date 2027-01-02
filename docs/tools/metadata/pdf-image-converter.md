---
tool: pdf-image-converter
name: "PDF to Image & Image to PDF"
classification: utility
subject: "Study & Teaching"
route: /utilities/pdf-image-converter
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
---

# PDF to Image & Image to PDF

## Purpose and scope

Render PDF pages to PNG images or combine PNG/JPEG images into a PDF locally. Source inspection: `PdfImageConverterUtility.tsx`. Combined PDF-to-image and images-to-PDF actions in source; compare with specialized PDF-to-Image and Image to PDF tools before expanding.

## External references

- [PDF24](https://tools.pdf24.org/en/pdf-to-images) — Competitive/workflow; DPI and quality controls for per-page JPG/PNG; compare output resolution, page selection and progress.
- [iLovePDF](https://www.ilovepdf.com/jpg_to_pdf) — Competitive/workflow; multi-image PDF with page size, orientation and margin options; benchmark order preview and explicit page sizing.
- [Adobe Acrobat](https://www.adobe.com/acrobat/online/pdf-to-jpg.html) — Competitive; whole-page PNG/JPG/TIFF conversion with downloadable pages; compare actual format and per-page download clarity. Keep Lycium browser-local.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.

## 2026-12-28 reliability and workflow pass

PDF24, iLovePDF and Acrobat references cover page selection and printable image layout. The old combined tool duplicated PDF processing but always rendered the first 20 pages and auto-downloaded fit-only image PDFs. The combined route now composes existing PdfToImageUtility and ImageToPdfUtility, exposing bounded selected-page rendering, per-page/ZIP results and resolution controls as well as image ordering, printable page-size/margin/orientation settings and intentional PDF download. Switching direction keeps each workspace state. No new dependency/adoption; shared existing primitives. Added browser case checks actual second-page PNG dimensions, selected PDF layout and mode-switch preservation; hosted/production verification pending.

## 2027-01-02 scoped workflow pass

The existing composed Images → PDF view inherits the individual page rotation and corrupt-page recovery improvements in [Image to PDF](./image-to-pdf.md). These are shared implementation changes, counted once against Image to PDF, not a separate improvement. PDF-to-PNG direction unchanged. Added actual combined-route corrupt-page recovery test; browser and deployment confirmation pending.
Shared image-to-PDF rotation preview uses explicit scoped containment and responsive card spacing; verify both entry points. Counts remain shared once.
