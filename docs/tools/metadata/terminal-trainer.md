---
tool: terminal-trainer
name: "Terminal Trainer"
classification: utility
subject: "Engineering"
route: /utilities/terminal-trainer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
---

# Terminal Trainer

## External references

- [GNU Coreutils manual](https://www.gnu.org/software/coreutils/manual/coreutils.html) — Command semantics reference. This trainer implements a limited browser filesystem, not a shell.

## 2026-12-16 compact utility refinement

Reuses the browser filesystem command service for an isolated practice workspace with command recall and reset. The terminal is not an operating-system shell.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.
