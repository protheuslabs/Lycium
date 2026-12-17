---
tool: image-metadata
name: "Image Metadata Viewer & Stripper"
classification: utility
subject: "General"
route: /utilities/image-metadata
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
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
