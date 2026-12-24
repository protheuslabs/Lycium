---
tool: heic-to-jpg
name: "HEIC to JPG"
classification: utility
subject: "General"
route: /utilities/heic-to-jpg
priority: standard
maturity: unassessed
review_status: cataloged-implementation-review-pending
---

# HEIC to JPG

Convert iPhone photos from HEIC or HEIF to JPG in your browser. The primary image is decoded locally, with adjustable JPEG quality. Quality is adjustable. The conversion does not preserve EXIF metadata. The existing image conversion limit applies after decoding.

## External references

- [FreeConvert HEIC to JPG](https://www.freeconvert.com/heic-to-jpg) — competitor workflow reference, reviewed 2026-12-23. The public page offers file selection and JPEG conversion. Its internal processing and retention practices were not verified.

## Open-source implementations

- **heic2any 0.0.4** — [upstream source](https://github.com/alexcorvi/heic2any/blob/3428539e643e112323a5b8a2c77c6402cb1372f6/src/heic2any.ts), reviewed 2026-12-23. The browser decoder handles HEIC and HEIF. The wrapper is MIT licensed and includes libheif components under LGPL terms. See [libheif](https://github.com/strukturag/libheif) for source and license information. Load only when a HEIC file is converted. Browser verification remains pending.
