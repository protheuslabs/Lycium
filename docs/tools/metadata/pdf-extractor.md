---
tool: pdf-extractor
name: "PDF Page Extractor"
classification: utility
subject: "Study & Teaching"
route: /utilities/pdf-extractor
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-31
---

# PDF Page Extractor

## 2026-12-16 scoped refinement

- Added live page-range validation and selected-page counts with persistent download links.
- Refined file and extraction controls into responsive cards.
- TypeScript and targeted ESLint checked. Browser PDF extraction remains unverified.


## 2026-12-26 scoped refinement

- [Adobe Acrobat extract PDF pages](https://www.adobe.com/acrobat/online/extract-pdf-pages.html) — workflow reference: explicit selection, separate derivative output.
- [Smallpdf Extract PDF Pages](https://smallpdf.com/extract-pdf-pages) — competitive benchmark: choose specific pages into a focused output.
- Corrected two workflows: require explicit selection instead of treating blank as all pages, and require explicit consent for an unsigned derivative from a signed PDF.
- Existing pdf-lib 1.17.1 (MIT; repository LICENSE.md and src/api/PDFDocument.ts copyPages); reuse shared pdfMutation split and inspection, no additional dependencies or copied code.

Verification: dec26-pdf-workflows.spec.ts covers actual exported bytes and UI workflows; combined browser verification pending. Redaction geometry unit and shared PDF mutation tests passed (8 model cases across three suites). No maturity promotion.

## External references

- [Adobe Acrobat extract PDF pages](https://www.adobe.com/acrobat/online/extract-pdf-pages.html)
- [Smallpdf Extract PDF Pages](https://smallpdf.com/extract-pdf-pages)

- [iLovePDF Split](https://www.ilovepdf.com/split_pdf) — **competitive; reviewed 2026-12-27.** Separate or extract page ranges; make selected page counts and output naming visible before export.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Open-Source Implementations

Existing [pdf-lib v1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1), [MIT license](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md), [PDFDocument implementation](https://github.com/Hopding/pdf-lib/blob/v1.17.1/src/api/PDFDocument.ts) verified at release tag. Direct reuse of installed dependency and shared PDF mutation primitives (no new package or copied upstream source). Continue existing dependency lock and license notices; no fork or new dependency license changes.


## 2026-12-31 scoped refinement

- Reference coverage reviewed against existing tier floor; existing references sufficient. Adobe Acrobat extract pages, Smallpdf Extract PDF Pages, and iLovePDF Split cover page selection and derivative output. Existing shared pdfMutation and installed pdf-lib 1.17.1 MIT copyPages retained; no new code adopted.
- Expose actual output order (including repeats), accessible validation, first/last-page shortcuts; verify last-page output width from synthetic 3-page document. Larger thumbnail selection interface and encrypted PDFs remain out of scope.
- Acceptance: e2e/dec31-media.spec.ts; combined hosted/browser verification pending, no maturity promotion.
