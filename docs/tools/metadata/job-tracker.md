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

## 2026-12-18 CSV intake reliability

- [Teal spreadsheet import](https://help.tealhq.com/en/articles/19026253-move-your-jobs-contacts-and-resume-information-from-teal-3-to-teal-4) is a workflow reference for migrating job records in bulk. [Huntr board export](https://help.huntr.co/en/articles/11757717-download-export-your-board) illustrates why normal migration files include distinct role, company, source, and stage columns.
- A bad priority, arrangement, or compensation could previously stop the entire import. Valid records now persist even when surrounding rows have invalid fields. The workspace shows both the accepted/skipped totals and the first row-specific errors. A structurally malformed file still fails before changing any records. Service and browser regressions use synthetic records only.
- Open-source evaluation: kept the existing browser-local CRM service and delimiter parser for this row validation defect. No dependency, upstream source, transport, or rating change.
