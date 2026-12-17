---
tool: job-tracker
name: "Job Application Tracker"
classification: utility
subject: "Business & Finance"
route: /utilities/job-tracker
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Job Application Tracker

## Purpose and users

Track applications by company, role, and pipeline stage in browser-local storage.

## 2026-12-15 scoped refinement

Applications now support editable follow-up dates, stage filtering with counts, and formula-safe CSV export. IDs use `crypto.randomUUID`; persistence waits for local-storage hydration. The capture form and pipeline cards use responsive Lycium styling.

Verification: targeted ESLint exited 0 with the existing hydration warning; `git diff --check` passed. No tests or rendered browser review were run.


## External references

- [Reference implementation or product documentation](https://www.tealhq.com/)


## 2026-12-17 portfolio consolidation

Existing CRM already provides companies, contacts, activity and pipeline views. No replacement was needed.
