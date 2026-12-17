---
tool: distraction-log
name: "Distraction Log"
classification: utility
subject: "Study & Teaching"
route: /utilities/distraction-log
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Distraction Log

## Purpose and users

Record focus interruptions by category and review patterns over time.

## 2026-12-15 scoped refinement

Added a seven-day/all-time view with category distribution and leading-category summary, plus formula-safe CSV export of the saved log. The summary, filter controls, and ledger now have responsive Lycium styling. Local persistence waits for hydration and new entries use unique IDs.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 cleanup follow-up

Added inline note and category corrections with compact controls. Category summaries recalculate after saving.

[ActivityWatch](https://github.com/ActivityWatch/activitywatch/tree/9e4ec6e0c28d21b333c6b3066fbfb644f75458f2) provides categorized activity summaries (MPL-2.0). Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.
