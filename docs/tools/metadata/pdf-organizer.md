---
tool: pdf-organizer
name: "PDF Merger and Splitter"
classification: utility
subject: "Study & Teaching"
route: /utilities/pdf-organizer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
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
- `apps/lycium-web/e2e/pdf-organizer-refinement.spec.ts` verifies that splitting respects the visible arranged order and skipped pages, and inspects the downloaded archive's PDF page dimensions on desktop and mobile Chromium.

## 2026-12-16 scoped refinement

- Split output now uses the current page arrangement and excludes skipped pages; the optional range acts as a filter over the kept pages. This aligns the split command with the organizer state the user just edited.
- Page cards have responsive sizing, clear included/skipped states, a contained preview region, and more legible action spacing. Range behavior is explained directly beneath the fields.
- Verification: PDF mutation tests (4 passed), TypeScript typecheck, targeted ESLint, and desktop/mobile Chromium E2E (2 passed). The E2E test opens the downloaded ZIP and confirms that page dimensions show the included page order is preserved.

## Next review

Test real uploaded coursework PDFs (including rotated, multi-page, encrypted, and signed files) in live Chromium.


## 2026-12-17 portfolio consolidation

Existing multi-document selection, reorder and undo were retained. Browser regression coverage remains to be extended.
