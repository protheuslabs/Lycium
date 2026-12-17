---
tool: ocr-scanner
name: "OCR Scanner"
classification: utility
subject: "General"
route: /utilities/ocr-scanner
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# OCR Scanner

## 2026-12-16 scoped refinement

- Added editable text export and copy, image validation, and bitmap/object URL cleanup.
- Refined the responsive source and transcription panels. Detection uses the browser TextDetector API where available; unsupported browsers retain manual transcription.
- TypeScript and targeted ESLint checked. Native OCR accuracy and browser availability remain unverified.


## External references

- [Reference implementation or product documentation](https://github.com/naptha/tesseract.js)


## 2026-12-17 portfolio consolidation

Local Tesseract worker, confidence and editable text.

[Tesseract.js 6.0.1](https://github.com/naptha/tesseract.js/tree/9d9b666ad5d253451857f4085763e2a9586e984f) is Apache-2.0. Worker, core and English model are served locally.
