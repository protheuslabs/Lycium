# TOOL-044 — Job Application Manager

## Product identity

- **Current product name:** Job Search CRM.
- **Current classification:** Expanded local-first utility; existing route and utility registration are retained for compatibility.
- **Route:** `/utilities/job-tracker`.
- **Target users:** Students, young professionals, freelancers, and aspiring entrepreneurs.
- **Primary use cases:** Track job opportunities, employer relationships, application history, follow-ups, and local application documents.
- **Strategic function:** Retention and workflow expansion; no market or revenue claim is made.
- **Lycium relationship:** Useful as a standalone workflow; no course enrollment or account is required.

## Competitive reference review

Reviewed 2026-12-12 for workflow patterns, not to claim feature parity or endorse a vendor. Product details, plans, and terms can change.

- [Teal Job Tracker tools](https://help.tealhq.com/en/articles/9525013-leveraging-your-job-tracker-tools) and [Contacts Tracker](https://help.tealhq.com/en/articles/9509581-getting-started-contacts-tracker): opportunity organization, reusable people, and follow-through.
- [Huntr Job Tracker](https://huntr.co/product/job-tracker): job-search-focused pipeline and record organization.
- [Simplify Job Tracker help](https://feedback.simplify.jobs/en/help/articles/2140179-use-the-job-tracker): capture and manage applications alongside a search workflow.
- [Jobscan Job Tracker](https://www.jobscan.co/job-tracker): application organization and search progress.
- [HubSpot Deals workspace](https://knowledge.hubspot.com/prospecting/create-and-manage-deals-in-the-sales-workspace): CRM relationship and activity context.
- [Pipedrive pipeline view](https://support.pipedrive.com/en/article/pipeline-view) and [deal detail](https://support.pipedrive.com/en/article/deal-detail-view): pipeline stages, record context, and history.
- [Trello advanced checklist due dates](https://support.atlassian.com/trello/docs/how-to-use-advanced-checklists-to-set-due-dates): reminder and completion behavior.

The useful synthesis for Lycium is a compact kanban/table pipeline, reusable company and contact records, a chronological activity log, due-date follow-ups, and portable data. AI, scraping, calendar/email synchronization, and hosted services are not required for this product's current workflow.

## Implementation decision

Keep Job Search CRM as an **expanded utility**, not a separate Studio. The utility registry already provides the product directory and stable route, while a full-width utility page supplies sufficient workspace space. This avoids another application shell and preserves the prior `/utilities/job-tracker` route.

The implementation uses a UI-independent typed operation API over one local repository. This is the concrete foundation for future programmatic/MCP access; no public server or second persistence stack is introduced. Sensitive company, contact, notes, descriptions, and document data remain browser-local unless the user exports it.

## Current V1 capabilities

- Overview, drag-and-drop pipeline, sortable applications table, companies, contacts, activities, documents, analytics, and stage configuration.
- Default stages: Interested, Researching, Preparing application, Applied, Recruiter screening, Interviewing, Final interview, Offer received, Accepted, Rejected, Withdrawn, and Archived.
- Application fields: reusable company, position, posting URL and description, location, work arrangement, employment type, compensation range/currency, source, application/closing dates, priority, next action, follow-up date, associated contacts, notes, and rejection/withdrawal reasons.
- Application edit, duplicate, archive/restore, search/filter, bulk stage updates, and auditable stage history.
- Reusable companies with website, industry, location, size, research notes, associated positions/contacts, and communication history.
- Contacts with company, role, email, phone, LinkedIn URL, relationship type, notes, last-contact time, and next follow-up.
- Logged email, call, screening, interview, referral, offer, rejection, note, and other activities; scheduled/completed reminders; overdue and upcoming views.
- Local file attachments and external document references. Files stay in IndexedDB; downloadable files are included in full JSON backups.
- Defined-denominator analytics for response, interview and offer conversion, average response time, stage duration, source performance, and applications per month. Pending applications are not counted as rejected.
- IndexedDB persistence with automatic saves, schema versioning, migration from the previous `lycium-job-tracker-v1` localStorage records, CSV import/export, and complete JSON backup/restore.
- Structured typed errors, operation receipts for caller-supplied idempotency keys, and bounded local audit history.

## Persistence and privacy

- **Primary store:** IndexedDB in the current browser origin (`lycium-job-application-crm`).
- **Legacy migration:** Existing records retain their application identifiers; equivalent employer names are consolidated into one company and prior stages/follow-up dates are mapped.
- **Portability:** CSV carries application fields; versioned JSON carries relationships, history, activities, notes, stages, document references, and local attachment bytes.
- **No server dependency:** No authentication, external API, AI provider, or hosted storage is needed for manual use.
- **User control:** The browser's site-data controls can clear local records; users should export a JSON backup before moving browsers/devices or clearing site data.

## Verification

- Deterministic unit tests cover migration, identity/relationships, duplicate detection, stage history, analytics denominators, CSV quoting and round trips, operation idempotency, reminders, and document backup restoration.
- Playwright verifies the legacy route, application/company/contact workflows, stage changes and history, communication activities, follow-up completion, local file download, CSV portability, JSON restore, reload persistence, and desktop/mobile viewport overflow.
- Build/typecheck and screenshots are tracked with the implementation work; any repository-wide pre-existing failure is reported separately from CRM failures.

## Deliberately deferred backlog

Only pursue after the manual local workflow is stable and specific use justifies it:

1. Browser extension or share-to-CRM capture for postings, with explicit preview and deduplication.
2. Calendar/email integrations with least-privilege OAuth, user confirmation before any message is sent, and clear sync conflict handling.
3. Resume and cover-letter version management, optionally composing with Document Studio.
4. Structured interview preparation and practice, using existing Assessment capabilities when appropriate.
5. Posting extraction, employer research assistance, and role/skills matching only after assessing privacy and model/provider costs.
6. MCP server exposure only after the typed local operations have stable contracts and tool-level permission boundaries.
7. Optional account sync only after users need cross-device access; preserve local mode and establish a clear export/delete path.

Do not add automatic application submission, email sending, scraping, paid services, fabricated activity, or external academic enrollment claims as implicit CRM behavior.

## Backlog status

- **Status:** V1 manual local-first CRM implemented in `codex/job-application-crm`; verification is recorded in the change report.
- **Priority:** Existing TOOL-044 prioritization is retained; estimates are planning judgments, not demand measurements.
- **Dependencies:** No new shared service is required. IndexedDB is sufficient for the current data and local attachments.
- **Next actionable task:** Gather feedback from real job-search use before adding synchronization, browser capture, or generative assistance.
- **History:** 2026-12-07 — initial backlog entry. 2026-12-12 — upgraded the existing tracker into the local-first CRM workspace and documented product-reference research and deferred integrations.
