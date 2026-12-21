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

## 2026-12-18 daily action list

The overview previously showed scheduled reminders and recently edited records, but saved actions and application deadlines were scattered across application details. The dashboard now puts upcoming deadlines and next steps above the metrics, links each directly to its application, and keeps closed jobs and expired unsubmitted listings out of the queue. Scheduled follow-ups remain separate. [Teal’s dashboard](https://help.tealhq.com/en/articles/9524944-exploring-the-dashboard) surfaces deadlines in the job grid; [Huntr Activities](https://help.huntr.co/en/articles/10042702-activities) separates pending tasks from completed history. Both reviewed Dec 18. No new data model, dependency, network access, or rating change. Synthetic model and browser tests cover deadline ordering, closed jobs, and opening the correct record.

## 2026-12-20 résumé versions and agent handoff

Documents supports named browser-local résumé versions from uploads or pasted text, an optional application link, and a résumé-only filter. The user downloads one selected file for an agent chat, not the complete CRM backup. No background access, upload to an agent, server storage, or application submission is implied. Existing documents and backups remain supported; the optional document kind and original filename preserve categorization and file type without requiring a migration. [Teal's job tracking guide](https://help.tealhq.com/en/articles/14435727-how-to-track-your-job-applications) is a workflow reference for linking the specific résumé version to a job.

### Open-Source Implementations

- Reference only: [OpenResume](https://github.com/xitanggg/open-resume/tree/4f8255a2c763479837f69f1dccf2a3338730cd79) at `4f8255a2c763479837f69f1dccf2a3338730cd79`, AGPL-3.0 per repository LICENSE. Reviewed the README's browser PDF parsing and `parseResumeFromPdf` architecture. Parser adoption, dependency integration, and license obligations are out of scope: reuse Lycium's existing IndexedDB attachment and download primitives instead. No third-party code or new dependencies.
