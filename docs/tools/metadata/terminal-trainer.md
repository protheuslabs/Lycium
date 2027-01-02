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

- [Webminal](https://www.webminal.org/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Online GNU/Linux terminal learning environment; benchmark progression from command prompt to useful practice feedback, not server shell parity.
- [JSLinux](https://bellard.org/jslinux/) — **technical/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Browser-hosted virtual machine choices expose an actual OS session; distinguish Lycium's simulated bounded filesystem from virtual machines and disclose unsupported commands.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2026-12-16 compact utility refinement

Reuses the browser filesystem command service for an isolated practice workspace with command recall and reset. The terminal is not an operating-system shell.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## 2026-12-28 improvement pass

Existing GNU Coreutils, Webminal and JSLinux references establish command-history workflow for bounded shell training. Source reproduced ArrowUp/Down discarding an unfinished command and focus remaining on clicked command controls instead of prompt. Restore original draft after history navigation and return focus after run/reset. Existing browser filesystem reused; no dependency. Tests: dec28-text.spec.ts. Next: compare supported command semantics; no claim of real OS shell parity.

## 2027-01-02 text redirection practice

GNU Coreutils/Webminal command references motivate consistent echo, quoting and pipeline semantics within advertised simulation limits. The utility intercepted every echo command and printed it literally, bypassing the shared browser-filesystem backend's existing redirection, quoting and text pipelines. Route echo through that backend; retain date convenience, isolation and bounded command surface. Shared engine already implements pipes and redirects; no operating-system shell, downloaded code or dependency added. Targeted backend tests and dedicated direct-route browser scenario verify the text write/read and pipeline loop. Final production evidence belongs to release validation. Next: review practice-scoped completion using existing commands and avoid promising shell parity.
