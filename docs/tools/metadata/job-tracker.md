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

## 2026-12-20 application triage

- In Applications, the first Priority sort puts Urgent before High, Normal, and Low. Follow-up sorts actual dates earliest first by default and keeps unscheduled applications at the end in either direction. The sorted table header exposes its direction to assistive technology.
- Direct workflow references: [Teal's job grid](https://help.tealhq.com/en/articles/9524944-exploring-the-dashboard) documents column sorting and editable follow-up dates; [Huntr Activities](https://help.huntr.co/en/articles/10042702-activities) documents due-date triage. Interaction reference: [Todoist priority](https://www.todoist.com/help/todoist/features/set-a-priority-in-todoist-Wy82Jp) documents sorting to surface urgent work. Accessibility reference: [W3C sortable table example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/). Reviewed documentation, not signed-in competitor workflows.
- Reused the existing application table, CRM fields and CSV intake. No dependency, upstream code, storage, rating, or maturity change. Regression coverage uses synthetic records only. Sorting preference is not persisted.

## 2026-12-18 reminder integrity

Saving an application without changing its follow-up date now leaves reminder IDs, dates, contacts and descriptions intact. An explicit change updates only the uniquely matched pending reminder; if several reminders share that date, it does not guess. Unit coverage checks both reminders, descriptions and contacts, rescheduling, clearing, and ambiguous matches. A synthetic browser test saves notes, reloads, and verifies both reminders are still open. No new data fields, dependency, network access, or rating change.

## 2026-12-20 résumé versions and agent handoff

Documents supports named browser-local résumé versions from uploads or pasted text, an optional application link, and a résumé-only filter. The user downloads one selected file for an agent chat, not the complete CRM backup. No background access, upload to an agent, server storage, or application submission is implied. Existing documents and backups remain supported; the optional document kind and original filename preserve categorization and file type without requiring a migration. [Teal's job tracking guide](https://help.tealhq.com/en/articles/14435727-how-to-track-your-job-applications) is a workflow reference for linking the specific résumé version to a job.

### Open-Source Implementations

- Reference only: [OpenResume](https://github.com/xitanggg/open-resume/tree/4f8255a2c763479837f69f1dccf2a3338730cd79) at `4f8255a2c763479837f69f1dccf2a3338730cd79`, AGPL-3.0 per repository LICENSE. Reviewed the README's browser PDF parsing and `parseResumeFromPdf` architecture. Parser adoption, dependency integration, and license obligations are out of scope: reuse Lycium's existing IndexedDB attachment and download primitives instead. No third-party code or new dependencies.

## 2026-12-22 portable backup review

A snapshot exported from a different browser may be older or contain independent changes; the local change counter is not a synchronization version. Before existing full replacement, review export/save timestamps, both record counts and matching-ID differences across applications, companies, contacts, activities, notes, documents and stages. Application details show both roles/stages or which copy has a record. Closing the review leaves storage unchanged; replacement still requires explicit confirmation. Backup filenames include revision and export time. This is metadata comparison, not a merge or a guarantee of attachment integrity; existing restore still validates the file. No network, schema or rating changes.

Reference workflow: [Teal migration review](https://help.tealhq.com/en/articles/19026253-move-your-jobs-contacts-and-resume-information-from-teal-3-to-teal-4) displays incoming mapping; [Firefox profile recovery](https://support.mozilla.org/en-US/kb/restore-bookmarks-passwords-and-data-from-an-old-firefox-profile) recommends backing up current data before recovery; [Git diff --no-index](https://git-scm.com/docs/git-diff) compares independent snapshots without modifying them. Reviewed Dec 22. Reused the existing CRM parser, IndexedDB store and restore contract. Comparator is a scoped typed data comparison, not a new general diff engine; no pasted upstream code or dependencies. Follow-up: design safely reviewed per-record reconciliation, including attachments and independently created IDs, before offering additive import.
