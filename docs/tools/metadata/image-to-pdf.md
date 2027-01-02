---
tool: image-to-pdf
name: "Image to PDF"
classification: utility
subject: "General"
route: /utilities/image-to-pdf
priority: standard
review_status: reviewed
last_substantive_review: 2027-01-02
---

# Image to PDF

## 2026-12-16 scoped refinement

- Added image previews with page reordering and removal before export. PNG and JPEG images are embedded locally using pdf-lib in the displayed order.
- Replaced the bare file input with responsive page cards and explicit actions. Object URLs are released when no longer used.
- TypeScript and targeted ESLint checked; browser PDF export remains unverified.

## External references

- [Adobe Acrobat JPG to PDF](https://www.adobe.com/acrobat/online/jpg-to-pdf.html) — **documentation reference, reviewed 2026-12-28.** competitive reference for converting photos into PDF documents. Compare image ordering and output preview.

- [iLovePDF JPG to PDF](https://www.ilovepdf.com/jpg_to_pdf) (direct benchmark) displays independent paper size, orientation and margin options. [Smallpdf JPG2PDF](https://smallpdf.com/blog/jpg2pdf) (workflow reference) documents A4/US Letter, orientation and margins. Prior Lycium pages were always sized to their source pixels; the output could not be prepared for standard printing.
- A single printable-page workflow now supports A4, US Letter or the existing fit-to-image format; portrait, landscape or source-aspect orientation on standard paper; and selected margins in points. Images are centered and proportionally fitted with no crop. Changing settings invalidates the old download. Fit-to-image preserves the previous default size at zero margin.
- Reused the existing `pdf-lib@1.17.1` dependency and PDF workflow (see SVC-06B in shared primitives), keeping all source image handling local. No dependency, code fork, or external conversion service was added.
- Evidence: reviewed first-party reference controls/documentation; did not upload images or directly execute competitor conversion. Model tests passed for fit, A4, Letter, centering, aspect and orientation. Scoped production-mode Chromium desktop and Pixel 7 browser cases in `e2e/dec25-media-parity.spec.ts` generated actual two-page PDFs and parsed exact media boxes; changed settings removed stale downloads and regenerated a fitted margin file. Full app/hosted browser and production checks remain pending.

## 2026-12-27 workflow pass

- Mixed selections retain valid PNG/JPEG pages while identifying unsupported files; a wholly unsupported selection leaves the prior output unchanged. Clear pages resets the working list and invalidates the previous download without repeated deletion.
- Reuse existing iLovePDF/Smallpdf references and pdf-lib; no new dependency. Browser regression verifies mixed upload generates an actual one-page PDF and clear removes prior output.

## 2027-01-02 scoped workflow pass

Existing Adobe, iLovePDF and Smallpdf layout workflows were adequate references; the [pdf-lib rotate/drawImage API](https://pdf-lib.js.org/docs/api/classes/pdfpage#drawimage) provides the direct implementation path. Installed pdf-lib **1.17.1** ([upstream tagged source](https://github.com/Hopding/pdf-lib/blob/v1.17.1/src/api/PDFPage.ts), src/api/PDFPage.ts drawImage, MIT license read in installed package). Installed direct dependencies: standard-fonts 1.0.0 MIT; upng 1.0.1 MIT; pako 1.0.11 MIT and Zlib; tslib 1.14.1 0BSD. Retain existing SVC-06B dependency and notices; no copied code or new package.
- Functional workflow: rotate each scanned/photo page clockwise, see rotation in preview, and generate actual PDF geometry with aspect-preserving centering. Rotation invalidates any prior output; automatic orientation uses rotated dimensions.
- Reliability: a failed image embed identifies the page number and filename, allowing removal/replacement and retry rather than an opaque conversion error.
- Model tests cover all quarter-turn placement and size; browser tests download and parse a rotated real PDF, identify a deliberately corrupt page, remove it and regenerate. Scoped model tests passed; browser and deployment verification pending. Real scanner/printer workflow and comparative parity remain unverified; no rating change.
Integrated visual inspection exposed rotated thumbnails escaping unstyled utility-class containers. The same page-rotation improvement now uses explicit scoped preview containment, responsive card layout and readable file/actions spacing. Verify the transformed preview stays within the card before PDF geometry/export checks.
