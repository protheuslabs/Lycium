---
tool: pdf-organizer
name: "PDF Merger and Splitter"
classification: utility
subject: "Study & Teaching"
route: /utilities/pdf-organizer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# PDF Merger and Splitter

## Purpose and users

Lets students merge multi-file lab packets, reorder or rotate pages, filter ranges, and split PDFs into individual files or ZIP archives locally in the browser without uploading coursework.

## External references

- [pdf-lib](https://pdf-lib.js.org/) — Client-side PDF creation and page mutation library (MIT license).
- [PDF.js](https://mozilla.github.io/pdf.js/) — Separate read-only rendering engine used solely for page thumbnail previews.

## Verified baseline

- Backed by shared primitive `SVC-06B` (`apps/lycium-web/src/runtime/pdfMutation.ts`), kept separate from `pdfjs-dist` rendering.
- Always produces derivative files (`-organized.pdf` / `merged-derivative.pdf` / `-split.zip`) and never alters Library originals.
- Explicitly rejects encrypted PDFs and requires explicit confirmation before stripping digital signature metadata into an unsigned derivative.

## Existing test coverage

- `apps/lycium-web/src/runtime/pdfMutation.test.ts`

## Next review

Test real uploaded coursework PDFs (including rotated, multi-page, encrypted, and signed files) in live Chromium.
