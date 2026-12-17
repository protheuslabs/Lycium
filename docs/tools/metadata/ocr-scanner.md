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
