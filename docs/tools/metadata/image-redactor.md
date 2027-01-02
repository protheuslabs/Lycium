---
tool: image-redactor
name: "Image Crop and Redactor"
classification: utility
subject: "Study & Teaching"
route: /utilities/image-redactor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2027-01-02
---

# Image Crop and Redactor

## Purpose and users

Lets students load screenshots locally on HTML5 2D Canvas, draw blackout or pixelate redaction rectangles over sensitive names/grades/IDs, crop to preset aspect ratios, resize, and export metadata-free PNG/WebP files with zero upload.

## External references

- [Adobe Photoshop Remove tool](https://helpx.adobe.com/ph_en/photoshop/desktop/repair-retouch/remove-objects-fill-space/remove-unwanted-objects-and-distractions.html) — **documentation reference, reviewed 2026-12-28.** interaction reference for selecting image regions and inspecting changes. Object removal is distinct from secure redaction.

- [MDN Web Docs: HTMLCanvasElement.toBlob()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) — Client-side canvas re-encoding and image format export without EXIF preservation.

- [iLoveIMG Face Blur](https://www.iloveimg.com/blur-face) — competitive; Provides image anonymization controls; benchmark repositionable coverage regions and export preview, but keep images local and prefer opaque irreversible covering for sensitive content.
- [GIMP Pixelize](https://docs.gimp.org/3.0/en/gimp-filter-pixelize.html) — workflow / reference only; Documents adjustable pixel block size and linked dimensions; offer a clearly labeled visual-obscuring option separate from reliable solid-redaction output.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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


## 2026-12-29 scoped workflow pass

Existing MDN canvas and ShareX/GIMP references retained: cap both canvas axes at 4096 pixels proportionally (including invalid max-width input), clamp tiny crop sizes, and refuse MIME fallback rather than naming unsupported PNG output WebP. Native canvas and existing pure geometry only. Pixelation is not secure redaction; physical touch/large-source decoding remain separate verification gaps.

Verification: related model suite passed (15 tests across QR, checksum, redaction, and Code 39); dec29-media.spec.ts added for representative UI/download, pointer and error paths. Browser and deployment verification pending; no score or maturity promotion.

## 2027-01-02 scoped workflow pass

Existing ShareX image editor, GIMP Pixelize and MDN Canvas/pointer references already cover local image repair and cautious annotation; ShareX remains reference-only, with no source reuse. Reuse native Canvas and existing SVC-08 geometry.
- Reliability: the newest selected image owns the decode result; older pending decodes cannot replace it. Disable export and drawing during replacement decoding, and keep previous edits if the latest decode fails.
- Privacy and reliability: opaque blackout now renders above mosaic layers even when a later mosaic overlaps. Keep the mosaic warning visible whenever any such layer remains. Crop settings and mode are locked during an active drag so source-coordinate anchoring cannot shift.
- Model tests cover layer precedence; browser regression covers replacement order, blocked stale export, actual opaque pixel and persistent mosaic warning. Scoped model tests passed; browser and deployment verification pending. Physical touch/stylus and third-party editor parity remain unverified; no score change.
