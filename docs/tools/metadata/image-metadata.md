---
tool: image-metadata
name: "Image Metadata Viewer & Stripper"
classification: utility
subject: "General"
route: /utilities/image-metadata
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-30
---

# Image Metadata Viewer & Stripper

## Purpose and users

Inspect image dimensions and basic file metadata, then re-encode a metadata-free image locally.

## 2026-12-15 scoped refinement

Clean images can now be exported as PNG, JPEG, or WebP; JPEG output is composited on white before encoding. Export failures are reported inline. Reworked the metadata summary, preview, and format selector for responsive layouts. Metadata removal remains a canvas re-encode and does not claim to inspect every embedded metadata field.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added a drag-and-drop/select target with a clear local-processing and file-size summary.
- The image detail card now presents the filename, dimensions, aspect ratio, original file size/type, a checkerboard-backed preview, and an explicit note about re-encoding.
- Restrict input to JPEG, PNG, and WebP. Rejecting GIF avoids silently flattening animated images into a still frame.
- Verification: focused model tests (2), TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (4) passed. Browser checks exercised a real dropped PNG and animated GIF rejection.

## External references (reviewed 2026-12-26)

- [ImageMagick Identify](https://imagemagick.org/identify/) — competitive workflow benchmark, reports frames and metadata separately; avoids treating animation as still-image content.
- [GIMP metadata submenu](https://docs.gimp.org/3.0/en_GB/gimp-image-metadata.html) — competitive workflow reference, distinguishes inspecting metadata and selecting privacy-sensitive export policies. Lycium retains a deliberately narrower clean-export workflow.
- [ImageMagick formats](https://imagemagick.org/script/formats.php/) — technical capability reference (animated PNG and WebP).
- [W3C PNG third edition](https://www.w3.org/TR/2025/REC-png-3-20250624/) and [WebP RIFF specification](https://developers.google.com/speed/webp/docs/riff_container) — format-level animation control markers. [MDN canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) explains unsupported requested formats can return PNG.

## Open-Source Implementations

[ImageMagick 7.1.2-39](https://github.com/ImageMagick/ImageMagick) official identify/format documentation, [ImageMagick license](https://imagemagick.org/license/) allows commercial use with attribution and redistribution conditions. Reference only: CLI/native deployment and delegate-license review not warranted for detecting two container markers; retain bounded browser re-encode and no external file upload or new dependency. No upstream code reused.

## 2026-12-26 correctness pass

Reject animation markers in APNG and animated WebP before decoding to a single frame. Preserve the existing GIF rejection. Check actual Blob MIME against chosen encoder before downloading to avoid silently naming fallback PNG bytes .webp or .jpg. Tests verify both markers, normal still chunks, and a simulated browser fallback. Export does not claim full EXIF inspection, nor color-profile preservation. No maturity promotion.

## External references

- [ImageMagick Identify](https://imagemagick.org/identify/)
- [GIMP metadata submenu](https://docs.gimp.org/3.0/en_GB/gimp-image-metadata.html)
- [ImageMagick formats](https://imagemagick.org/script/formats.php/)
- [W3C PNG third edition](https://www.w3.org/TR/2025/REC-png-3-20250624/)

- [ExifTool](https://github.com/exiftool/exiftool) — technical / reference only; Metadata reader/writer; use supported tag families as a benchmark for distinguishing removable metadata from unsupported formats. Review licenses and runtime before adoption.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.


## 2026-12-30 scoped workflow refinement

Existing ImageMagick/GIMP workflow references distinguish selected output from source. A hidden-extension input such as .png now produces a usable image-clean.png filename rather than an empty stem. Existing local metadata removal remains unchanged; dec30-media uses a real synthetic canvas PNG and verifies download filename. Verification: regression cases added; shared run pending. No maturity promotion.
