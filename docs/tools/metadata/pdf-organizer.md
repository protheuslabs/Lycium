---
tool: pdf-organizer
name: "PDF Merger and Splitter"
classification: utility
subject: "Study & Teaching"
route: /utilities/pdf-organizer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# PDF Merger and Splitter

## Purpose and users

Lets students merge multi-file lab packets, reorder or rotate pages, filter ranges, and split PDFs into individual files or ZIP archives locally in the browser without uploading coursework.

## External references

- [pdf-lib](https://pdf-lib.js.org/) — Client-side PDF creation and page mutation library (MIT license).
- [PDF.js](https://mozilla.github.io/pdf.js/) — Separate read-only rendering engine used solely for page thumbnail previews.

- [Smallpdf Merge](https://smallpdf.com/merge-pdf) — **competitive; reviewed 2026-12-27.** Multi-file import and merged output; compare clear source order and export confirmation.
- [iLovePDF Split](https://www.ilovepdf.com/split_pdf) — **competitive; reviewed 2026-12-27.** Range split and individual output workflow; preserve explicit page selection and separate-file naming.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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


## 2026-12-26 scoped refinement

- [Adobe Acrobat organize pages](https://helpx.adobe.com/acrobat/web/edit-pdfs/organize-documents/organize-pages.html) — workflow reference for rotating and rearranging selected thumbnails before saving.
- [Adobe Acrobat combine/merge/split](https://helpx.adobe.com/ee/acrobat/how-to/combine-merge-split-extract-pdf-files.html) — workflow benchmark: splitting by page count after arrangement.
- Corrected two workflows: split outputs now preserve each actual tile's rotation (including duplicate page tiles with different rotations), and replacement PDF resets old undo/redo, selection, and signature consent. Reject non-whole split sizes.
- Existing pdf-lib 1.17.1 (MIT, repository LICENSE.md and src/api/PDFPage.ts setRotation); shared pdfMutation transform preserves page state. Existing fflate 0.8.3 ZIP API. No copied code or dependencies.

Verification: dec26-pdf-workflows.spec.ts covers actual exported bytes and UI workflows; combined browser verification pending. Redaction geometry unit and shared PDF mutation tests passed (8 model cases across three suites). No maturity promotion.

## Open-Source Implementations

Existing [pdf-lib v1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1), [MIT license](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md), [PDFDocument implementation](https://github.com/Hopding/pdf-lib/blob/v1.17.1/src/api/PDFDocument.ts) verified at release tag. Direct reuse of installed dependency and shared PDF mutation primitives (no new package or copied upstream source). Continue existing dependency lock and license notices; no fork or new dependency license changes.


## 2026-12-31 scoped refinement

- Reference coverage reviewed against existing tier floor; existing references sufficient. Smallpdf Merge and iLovePDF Split offer clear ordered selection; reuse installed PDF.js read-only thumbnails and pdf-lib mutations with existing license notices. No new dependency or source reuse.
- Maintain selected-page identity when duplicating a preceding page; prevent stale previous-document export after failed replacement and allow same-file reselection. Browser regression checks actual duplicated/rotated output pages and stale state invalidation on corrupt upload. Large-document performance remains unverified.
- Acceptance: e2e/dec31-media.spec.ts; combined hosted/browser verification pending, no maturity promotion.
