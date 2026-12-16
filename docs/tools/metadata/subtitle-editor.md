---
tool: subtitle-editor
name: "Subtitle Editor"
classification: utility
subject: "General"
route: /utilities/subtitle-editor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Subtitle Editor

## Purpose and users

Create subtitle cues and export them as an SRT file.

## 2026-12-15 scoped refinement

Cue creation validates SRT timestamp syntax and requires an end time after the start; cues are displayed and exported in chronological order with reindexed cue numbers. Reworked the cue editor and timeline list for responsive, readable layouts.

Verification: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.
