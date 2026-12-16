---
tool: subtitle-editor
name: "Subtitle Editor"
classification: utility
subject: "General"
route: /utilities/subtitle-editor
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Subtitle Editor

## Purpose and users

Create subtitle cues and export them as an SRT file.

## 2026-12-15 scoped refinement

Cue creation validates SRT timestamp syntax and requires an end time after the start; cues are displayed and exported in chronological order with reindexed cue numbers. Reworked the cue editor and timeline list for responsive, readable layouts.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added SRT import with validation for numbered cues, timestamp ranges, and non-empty text; supports BOM and CRLF files, preserves multiline cue text, and sorts imported cues chronologically.
- Added a cue count, accessible import control, clearer cue timing/text hierarchy, and theme-token styling across narrow layouts.
- Fixed download URL cleanup to occur after the browser has had time to consume the SRT.
- Verification: focused model tests (3), TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (4) passed. Browser cases cover valid import/order/multiline text/export and malformed-file recovery.
