---
tool: ocr-scanner
name: "OCR Scanner"
classification: utility
subject: "General"
route: /utilities/ocr-scanner
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-27
---

# OCR Scanner

## 2026-12-16 scoped refinement

- Added editable text export and copy, image validation, and bitmap/object URL cleanup.
- Refined the responsive source and transcription panels. Detection uses the browser TextDetector API where available; unsupported browsers retain manual transcription.
- TypeScript and targeted ESLint checked. Native OCR accuracy and browser availability remain unverified.


## External references

- [Reference implementation or product documentation](https://github.com/naptha/tesseract.js)

- [OCR.space](https://ocr.space/) — **competitive; reviewed 2026-12-27.** Image/PDF intake and editable recognized text; give users a clear recognition state and correction/export path without uploading documents.
- [Adobe Acrobat OCR correction](https://helpx.adobe.com/acrobat/desktop/create-documents/scan-documents-to-pdfs/fix-scanned-text.html) — **workflow; reviewed 2026-12-27.** Review uncertain recognition and correct words; make manual correction and source image comparison explicit.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-17 portfolio consolidation

Local Tesseract worker, confidence and editable text.

[Tesseract.js 6.0.1](https://github.com/naptha/tesseract.js/tree/9d9b666ad5d253451857f4085763e2a9586e984f) is Apache-2.0. Worker, core and English model are served locally.

## 2026-12-27 workflow pass

- Add cancel during worker startup or scan; job-generation guard prevents canceled recognition or progress from overwriting the next attempt or manually corrected text. Lock text during active recognition. Export a text filename based on the selected image instead of every download being scan.txt.
- First-party workflow references reviewed: [OneNote copy text from pictures](https://support.microsoft.com/en-gb/onenote/onenote-help-and-learning/copy-text-from-pictures-and-file-printouts-using-ocr-in-onenote?nochrome=true) documents editable copy and delayed OCR; [Google Drive OCR](https://support.google.com/drive/answer/176692) shows image-to-text conversion and limitations. No external uploads. Existing pinned Tesseract implementation retained.
- Browser regression cancels a delayed OCR worker and verifies editable text exported under the source name; this does not verify OCR accuracy.


## 2026-12-31 workflow refinements

Existing OCR.space and Adobe Acrobat correction workflows emphasize review and reset. Reject empty uploads before OCR startup and provide clear scan action removing image, confidence, and corrected text. Browser case checks rejected empty image and clears manual correction, not actual recognition. Existing pinned Tesseract runtime retained. Remaining gap: representative text recognition accuracy and multi-language support. No maturity promotion or competitor parity claim.
