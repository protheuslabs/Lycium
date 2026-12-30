---
tool: job-tracker
name: "Job Application Tracker"
classification: utility
subject: "Business & Finance"
route: /utilities/job-tracker
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-29
---

# Job Application Tracker

## Purpose and users

Track applications by company, role, and pipeline stage in browser-local storage.

## 2026-12-15 scoped refinement

Applications now support editable follow-up dates, stage filtering with counts, and formula-safe CSV export. IDs use `crypto.randomUUID`; persistence waits for local-storage hydration. The capture form and pipeline cards use responsive Lycium styling.

Verification: targeted ESLint exited 0 with the existing hydration warning; `git diff --check` passed. No tests or rendered browser review were run.


## External references

- [Reference implementation or product documentation](https://www.tealhq.com/)

- [Huntr contact tracking](https://help.huntr.co/en/articles/10089169-contacts-and-documents) — competitive/workflow; Maintains recruiter contact info and job-search documents; benchmark linked contacts, interview notes and résumé attachments with local privacy.
- [Jobscan Job Tracker](https://www.jobscan.co/job-tracker) — competitive; Stores application stages, notes and interviews; improve follow-up queues and source links, and never invent résumé match scores.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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

## 2026-12-21 bulk stage safety

Changing search, stage, or priority clears the Applications selection. Bulk stage changes apply only to selected records visible in the table, and a successful operation clears the selection. The existing CRM stage service, pipeline data, and table are reused without dependencies or a storage change. The synthetic browser regression checks that a filtered-out record keeps its old stage. [Huntr's job board](https://help.huntr.co/en/articles/13413245-the-job-board) and [Shopify's filtered bulk actions](https://help.shopify.com/en/manual/products/searching-filtering) were reviewed as workflow references only. No scoring or maturity change.

## 2026-12-23 independent activity and follow-up drafts

Two reproduced defects in the activity workflow: the activity and reminder composers mirrored titles, link selections and details, so saving one cleared the other; local date-time controls displayed UTC values and then interpreted them as local times. Separate the existing two draft states, preserving each through tab switches, and convert saved timestamps to local wall-clock minutes for the log default and contact edits. Persisted ISO timestamps, service APIs and IndexedDB remain unchanged. Reuse existing manual CRM and native date controls; the previously reviewed Huntr Activities and Teal dashboard/contact workflow references remain relevant, and the Exam Countdown local-time correction informed the conversion. No external code, dependencies, network access or scoring changes.

Evidence: both new synthetic regressions failed on main on desktop and Pixel 7 (mirrored title and eight-hour offset in Los Angeles); all four passed in the minified scoped production-mode CRM component. Existing synthetic CRM browser suite plus new cases: 20/20 desktop/mobile, including actual backup JSON, reload, recording and scheduling distinct records, and contact timestamp round trips. Service/model tests: 23/23. Full application build, hosted checks and live verification pending; do not mark mature or released. Next: validate actual Pages routes after protected merge.

## 2026-12-27 calendar date fidelity

Imported date-only applied and follow-up fields (for example, December 23) appeared one day early in a Pacific-time browser because the presentation treated them as UTC instants. Reproduced on exact deployed main in Chromium desktop and Pixel 7 using synthetic CSV. Preserve the imported calendar day in displayed labels while genuine timestamp records retain local date formatting. Related workflow references already reviewed: Teal job-grid and Huntr activity date triage above. No schema, underlying date, reminder scheduling, dependency or maturity change. Regression covers date-only and timestamp rows before and after reload; production verification of the fix remains pending.

Scoped minified CRM browser replay passed 16/16 desktop/Pixel 7 cases (including this regression and the prior 14 workflow checks); 23/23 existing model/service tests and scoped strict TypeScript passed. Full application and hosted release gates are still required.

## 2026-12-20 résumé versions and agent handoff

Documents supports named browser-local résumé versions from uploads or pasted text, an optional application link, and a résumé-only filter. The user downloads one selected file for an agent chat, not the complete CRM backup. No background access, upload to an agent, server storage, or application submission is implied. Existing documents and backups remain supported; the optional document kind and original filename preserve categorization and file type without requiring a migration. [Teal's job tracking guide](https://help.tealhq.com/en/articles/14435727-how-to-track-your-job-applications) is a workflow reference for linking the specific résumé version to a job.

### Open-Source Implementations

- Reference only: [OpenResume](https://github.com/xitanggg/open-resume/tree/4f8255a2c763479837f69f1dccf2a3338730cd79) at `4f8255a2c763479837f69f1dccf2a3338730cd79`, AGPL-3.0 per repository LICENSE. Reviewed the README's browser PDF parsing and `parseResumeFromPdf` architecture. Parser adoption, dependency integration, and license obligations are out of scope: reuse Lycium's existing IndexedDB attachment and download primitives instead. No third-party code or new dependencies.

## 2026-12-22 portable backup review

A snapshot exported from a different browser may be older or contain independent changes; the local change counter is not a synchronization version. Before existing full replacement, review export/save timestamps, both record counts and matching-ID differences across applications, companies, contacts, activities, notes, documents and stages. Application details show both roles/stages or which copy has a record. Closing the review leaves storage unchanged; replacement still requires explicit confirmation. Backup filenames include revision and export time. This is metadata comparison, not a merge or a guarantee of attachment integrity; existing restore still validates the file. No network, schema or rating changes.

Reference workflow: [Teal migration review](https://help.tealhq.com/en/articles/19026253-move-your-jobs-contacts-and-resume-information-from-teal-3-to-teal-4) displays incoming mapping; [Firefox profile recovery](https://support.mozilla.org/en-US/kb/restore-bookmarks-passwords-and-data-from-an-old-firefox-profile) recommends backing up current data before recovery; [Git diff --no-index](https://git-scm.com/docs/git-diff) compares independent snapshots without modifying them. Reviewed Dec 22. Reused the existing CRM parser, IndexedDB store and restore contract. Comparator is a scoped typed data comparison, not a new general diff engine; no pasted upstream code or dependencies. Follow-up: design safely reviewed per-record reconciliation, including attachments and independently created IDs, before offering additive import.
