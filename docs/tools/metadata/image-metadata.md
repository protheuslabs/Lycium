---
tool: image-metadata
name: "Image Metadata Viewer & Stripper"
classification: utility
subject: "General"
route: /utilities/image-metadata
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Image Metadata Viewer & Stripper

## Purpose and users

Inspect image dimensions and basic file metadata, then re-encode a metadata-free image locally.

## 2026-12-15 scoped refinement

Clean images can now be exported as PNG, JPEG, or WebP; JPEG output is composited on white before encoding. Export failures are reported inline. Reworked the metadata summary, preview, and format selector for responsive layouts. Metadata removal remains a canvas re-encode and does not claim to inspect every embedded metadata field.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
