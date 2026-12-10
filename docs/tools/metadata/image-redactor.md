---
tool: image-redactor
name: "Image Crop and Redactor"
classification: utility
subject: "Study & Teaching"
route: /utilities/image-redactor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Image Crop and Redactor

## Purpose and users

Lets students load screenshots locally on HTML5 2D Canvas, draw blackout or pixelate redaction rectangles over sensitive names/grades/IDs, crop to preset aspect ratios, resize, and export metadata-free PNG/WebP files with zero upload.

## External references

- [MDN Web Docs: HTMLCanvasElement.toBlob()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) — Client-side canvas re-encoding and image format export without EXIF preservation.

## Verified baseline

- Implemented normalized crop/aspect geometry and drag-box normalization in `apps/lycium-web/src/components/Utilities/imageRedactorModel.ts`.
- Added pointer-capture 2D Canvas redaction and PNG/WebP export in `apps/lycium-web/src/components/Utilities/ImageRedactorUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/imageRedactorModel.test.ts`

## Next review

Inspect touch/pointer redaction accuracy and mobile canvas layout in a live Chromium browser.
