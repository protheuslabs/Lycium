---
tool: image-to-pdf
name: "Image to PDF"
classification: utility
subject: "General"
route: /utilities/image-to-pdf
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Image to PDF

## 2026-12-16 scoped refinement

- Added image previews with page reordering and removal before export. PNG and JPEG images are embedded locally using pdf-lib in the displayed order.
- Replaced the bare file input with responsive page cards and explicit actions. Object URLs are released when no longer used.
- TypeScript and targeted ESLint checked; browser PDF export remains unverified.
