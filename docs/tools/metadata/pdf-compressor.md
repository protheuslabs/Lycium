---
tool: pdf-compressor
name: "PDF Compressor"
classification: utility
subject: "General"
route: /utilities/pdf-compressor
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# PDF Compressor

## 2026-12-16 scoped refinement

- Preserved the loaded PDF document during object-stream optimization and reported actual size change.
- Added an explicit optimization step with responsive file and result cards.
- TypeScript and targeted ESLint checked. Images are not recompressed; output can grow.
