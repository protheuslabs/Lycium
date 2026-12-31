---
tool: file-converter
name: "File Converter"
classification: utility
subject: "General"
route: /utilities/file-converter
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-27
---

# File Converter

## 2026-12-16 scoped refinement

- Convert explicitly after selecting a format, with JPEG/WebP quality controls, encoding support checks and a 32 megapixel bound.
- Added a responsive settings and download surface with output size. Conversion remains local; object URLs and bitmaps are released.
- TypeScript and targeted ESLint checked; browser encoding remains unverified.

## HEIC to JPEG

Select a HEIC or HEIF photo to default to JPEG. The browser decodes the primary image locally using [heic2any](https://github.com/alexcorvi/heic2any) (MIT, including libheif components under LGPL terms), then exports it with the selected quality. Metadata such as EXIF is not preserved. The existing 32 megapixel limit applies after decoding.

## External references

- [Adobe Acrobat PDF to JPG](https://www.adobe.com/acrobat/online/pdf-to-jpg.html) — **documentation reference, reviewed 2026-12-28.** adjacent document conversion reference. Compare clear output format selection and download; PDF conversion belongs to Lycium’s PDF tools.

- [FreeConvert HEIC to JPG](https://www.freeconvert.com/heic-to-jpg) — competitor workflow reference, reviewed 2026-12-23. Lycium processes files locally.

- [CloudConvert file conversion](https://cloudconvert.com/docs/operations/convert-files) (competitive, 2026-12-27): documents a conversion operation with explicit format; make accepted input and destination format visible and reject unsupported pairs before processing.
- [Convertio conversion workflow](https://support.convertio.co/hc/en-us/articles/360004386514-How-to-perform-file-conversions) (workflow, 2026-12-27): choose output per selected file; preserve per-file output and errors in local batch conversion rather than imply cloud conversion or upload.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## 2026-12-27 workflow pass

- [CloudConvert Image Converter](https://cloudconvert.com/image-converter) first-party feature documentation reviewed: resolution, quality and file size controls. Added local maximum edge presets, preserving aspect ratio and avoiding upscaling, with exact output dimensions and invalidation when settings change. Explicit metadata-loss notice; same shared implementation used by HEIC-to-JPG; count as one shared change.
- Reuse browser ImageBitmap/Canvas and existing heic2any; no new dependency. Model tests cover landscape, portrait, no-upscale, thin images. Browser regression parses output PNG dimensions.


## 2026-12-31 workflow refinements

CloudConvert format/size workflow and existing heic2any implementation retained. Reject unsupported, empty and >20 MiB files before decoding; name exported images from hidden-extension-only files using a meaningful fallback. Browser case checks empty upload and real PNG encoding with actual dimensions, not HEIC decoding. Production verification pending. Remaining gap: batch conversion and actual HEIC fixture coverage. No maturity promotion or competitor parity claim.
