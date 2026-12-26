---
tool: image-redactor
name: "Image Crop and Redactor"
classification: utility
subject: "Study & Teaching"
route: /utilities/image-redactor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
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


## 2026-12-26 scoped refinement

- [ShareX Image Editor](https://getsharex.com/docs/image-editor) — competitive workflow reference for cropping, editable pixelation, and cancelling incomplete annotation edits before export. Windows desktop code is not used.
- [MDN canvas pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) — technical workflow reference for pointer capture and cancellation.
- [MDN canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) — export technical reference; existing native API, no third-party implementation added.
- Redactions are now attached to original image coordinates and clipped to the active crop, so resizing or changing the crop cannot shift a mask away from sensitive source pixels. Pointer cancellation discards incomplete boxes, pointer release uses its final coordinates, touch-action supports drawing, and pixelation carries an explicit warning.
- Existing native Canvas and pure geometry reused; no external code/dependencies. Pixelation is not a secure substitute for blackout.

Verification: dec26-pdf-workflows.spec.ts covers actual exported bytes and UI workflows; combined browser verification pending. Redaction geometry unit and shared PDF mutation tests passed (8 model cases across three suites). No maturity promotion.
