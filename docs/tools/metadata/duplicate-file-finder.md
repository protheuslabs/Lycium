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

## External references

- [fclones](https://github.com/For-Backup/fclones-duplicate-finder) (technical reference only; first-party page reviewed 2026-12-27, not executed). Duplicate finder groups identical file content; compare clearly scoped scanning and byte-saving summaries. Native CLI and upstream license unreviewed; no source reused.

- [dupeGuru folder selection](https://dupeguru.voltaicideas.net/help/en/folders.html) (workflow competitor) supports choosing folders and traversing subfolders. The prior Lycium file picker could not select a directory or distinguish identically named nested files. Folder selection now uses the native browser directory picker, retaining relative paths in the result. Regular multi-file selection is unchanged.
- [Czkawka FAQ](https://github.com/qarmin/czkawka/blob/master/instructions/FAQ.md#q-can-i-export-results-as-json-for-use-in-my-own-scripts) (workflow competitor) documents portable JSON reports with paths, sizes and hashes. Duplicate groups now include an exportable local JSON report with exact hashes, relative paths, sizes, and the extra copy count and byte total assuming one copy per group is retained. No deletion or modification is performed.
- Reused the existing browser File and Web Crypto SHA-256 APIs and shared byte formatting, rather than introducing a native scanner or a new dependency. Directory selection requires browser support for webkitdirectory; the separate file picker remains available. Matching-size file bounds remain unchanged.
- Evidence: first-party documentation was reviewed; competitor software was not installed or directly exercised. Scoped production-mode Chromium desktop and Pixel 7 cases in `e2e/dec25-media-parity.spec.ts` passed with a synthetic nested folder, same-size different content exclusion, exact exported JSON and 4 B redundant bytes. Full app/hosted browser and production checks remain pending.

## 2026-12-28 reliability and workflow pass

The fclones, dupeGuru and Czkawka references already cover scanning and report workflows. A large matching-size group previously could not be interrupted; cancellation now invalidates the scan generation, prevents late results and enables a fresh selection, preserving local-only/no-deletion scope. In-flight hashing finishes but cannot publish obsolete results. Added cancellation/restart workflow in dec28-media.spec.ts; hosted/production verification pending.
