---
tool: duplicate-file-finder
name: "Duplicate File Finder"
classification: utility
subject: "General"
route: /utilities/duplicate-file-finder
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Duplicate File Finder

## 2026-12-16 scoped refinement

- Skipped hashing files with unique sizes and bounded in-memory hashing of matching candidates.
- Added progress, error feedback and responsive grouped digest results.
- TypeScript and targeted ESLint checked. Large matching files above 256 MiB require another tool.
