---
tool: digital-declutter
name: "Digital Decluttering Workspace"
classification: utility
subject: "General"
route: /utilities/digital-declutter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Digital Decluttering Workspace

## Purpose and users

Track cleanup actions across digital areas such as email, downloads, browser tabs, and cloud storage.

## 2026-12-15 scoped refinement

Area filters and a remove-completed action make larger lists easier to work through. Empty saved lists now remain empty after reload rather than repopulating defaults. Progress, task rows, and custom-action fields use responsive Lycium theme styles and accessible labels; persistence waits for initial hydration.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 cleanup follow-up

Added a compact undo action after removing completed tasks. Restored tasks retain their completion status.

[Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb) provides a task-management reference (AGPL-3.0). Lycium keeps its existing local checklist and adds a small reversible removal action. Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.
