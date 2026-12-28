---
tool: image-to-pdf
name: "Image to PDF"
classification: utility
subject: "General"
route: /utilities/image-to-pdf
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-27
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
