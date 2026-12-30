---
tool: image-converter
name: "Image Compressor & Converter"
classification: utility
subject: "General"
route: /utilities/image-converter
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
last_substantive_review: 2026-12-30
---

# Image Compressor & Converter

## Purpose and scope

Resize, compress, and convert PNG, JPEG, and WebP images locally in your browser. Source inspection: `ImageConverterUtility.tsx`. Browser canvas resize, encoder quality choice and PNG/JPEG/WebP export; exact encoder type, failures, accessibility and large inputs need workflow verification.

## External references

- [Adobe Photoshop](https://www.adobe.com/products/photoshop.html) — **documentation reference, reviewed 2026-12-28.** competitive reference for image editing and export. Compare format and quality controls for the conversion workflow.

- [Squoosh](https://github.com/GoogleChromeLabs/squoosh) — Competitive/technical reference only; browser-local compression with several codecs and size comparison; compare original/output byte size and clear visual quality feedback.
- [XnConvert](https://www.xnview.com/en/how-to-batch-convert-and-batch-process/) — Competitive/workflow; batch resize and format conversion via ordered actions and output settings; compare explicit dimension and format choices; batch scope optional.
- [ImageMagick](https://imagemagick.org/command-line-processing/) — Technical reference only; documented geometry constraints and PNG-to-WebP encoding; benchmark aspect preservation, no unintended upscaling and exact artifact format.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.

## 2026-12-28 reliability and workflow pass

Existing Squoosh/XnConvert/ImageMagick references cover explicit dimensions and output settings. Source showed blank widths coercing to 100, unbounded height/canvas and ignored decode failures (a stale image could be downloaded with the new filename). Bounded aspect-preserving integer sizing and 32 MP limits now prevent invalid canvas exports; processing state, explicit decode/encoder failure, stale-result invalidation and white JPEG background prevent misleading artifacts. Reused browser bitmap/canvas and established File Converter safeguards; no dependency adoption. Added sizing model and actual PNG byte/dimension and invalid-replacement workflow tests; hosted/production verification pending.


## 2026-12-30 scoped workflow refinement

Squoosh/ImageMagick/XnConvert existing references distinguish supported codecs and frames. Reuse the existing Image Metadata input byte limit (20 MiB) and PNG/WebP animation markers before decode, avoiding silent frame loss and oversized reads. UI states exact still-image and size restrictions; existing canvas codec remains unchanged. Browser fixture verifies animated PNG and oversize rejection before decoding; actual animated frame conversion remains out of scope. Verification: regression cases added; shared run pending. No maturity promotion.
