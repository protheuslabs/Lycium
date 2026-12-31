---
tool: heic-to-jpg
name: "HEIC to JPG"
classification: utility
subject: "General"
route: /utilities/heic-to-jpg
priority: standard
maturity: unassessed
last_substantive_review: 2026-12-27
review_status: cataloged-implementation-review-pending
---

# HEIC to JPG

Convert iPhone photos from HEIC or HEIF to JPG in your browser. The primary image is decoded locally, with adjustable JPEG quality. Quality is adjustable. The conversion does not preserve EXIF metadata. The existing image conversion limit applies after decoding.

## External references

- [FreeConvert HEIC to JPG](https://www.freeconvert.com/heic-to-jpg) — competitor workflow reference, reviewed 2026-12-23. The public page offers file selection and JPEG conversion. Its internal processing and retention practices were not verified.

- [Adobe Express HEIC to JPG](https://www.adobe.com/express/feature/image/convert/heic-to-jpg) (competitive/workflow, 2026-12-27): documents upload and download conversion on web and mobile; make a one-step local download with explicit supported file-size limit.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Open-source implementations

- **heic2any 0.0.4** — [upstream source](https://github.com/alexcorvi/heic2any/blob/3428539e643e112323a5b8a2c77c6402cb1372f6/src/heic2any.ts), reviewed 2026-12-23. The browser decoder handles HEIC and HEIF. The wrapper is MIT licensed and includes libheif components under LGPL terms. See [libheif](https://github.com/strukturag/libheif) for source and license information. Load only when a HEIC file is converted. Browser verification remains pending.

## 2026-12-27 workflow pass

- Shared File Converter maximum-edge presets now also available here; same aspect-preserving local JPEG export, no upscale, exact output dimensions and explicit metadata-loss notice. [CloudConvert JPEG Converter](https://cloudconvert.com/jpeg-converter) reviewed for resolution and quality options. Existing pinned heic2any decoder retained; no new dependency. Shared resize helper and PNG browser case cover common sizing logic, not actual HEIC decoding in this pass. Count once with File Converter.


## 2026-12-31 workflow refinements

Shared File Converter input validation and fallback filename also apply here, counted once with File Converter. Existing heic2any dependency and licensing unchanged; no new source adoption and no HEIC decoding claim. Remaining gap: actual HEIF fixtures and browser verification. No maturity promotion or competitor parity claim.
