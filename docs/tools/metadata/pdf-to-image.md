---
tool: pdf-to-image
name: "PDF to Image"
classification: utility
subject: "General"
route: /utilities/pdf-to-image
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# PDF to Image

## 2026-12-16 scoped refinement

- Select specific pages and output resolution instead of silently exporting only the first 20 pages. PNGs are generated locally using the existing PDF.js worker.
- Added responsive settings and preview cards with pixel dimensions and individual downloads.
- Limits: 100 MiB input, 20 pages per batch, and bounded canvas pixel counts. TypeScript and targeted ESLint checked; full browser PDF export remains unverified.
