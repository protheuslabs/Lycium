---
tool: relationship-manager
name: "Relationship Manager"
classification: utility
subject: "General"
route: /utilities/relationship-manager
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Relationship Manager

## Purpose and users

Keep a private browser-local contact list with relationship, last check-in, and notes.

## 2026-12-15 scoped refinement

Added formula-safe CSV export of contact records. Check-in dates now use local calendar dates. Local persistence waits for saved data to load, and cards/form inputs use responsive Lycium theme styles with accessible labels.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Compact contact editing updates names, relationships and notes without changing check-in dates.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.


## 2026-12-27 scoped workflow improvement

Reference review (first-party docs, not hands-on competitor testing, 2026-12-27): [Monica dashboard](https://monicahq.com/en/features/dashboard/) — competitive workflow reference for last-contact recency and follow-up; [Google Contacts](https://support.google.com/contacts/answer/12732221) — date editing interaction reference.

Retrospective/correctable check-in dates and oldest-first sorting support identifying neglected contacts. Existing contact format and CSV stay unchanged; no external contact transfer. No reminders or sync. Test: backdate two contacts, sort, edit earlier date, reload.

Implementation decision: small corrections to existing browser-local state, date fields, and export patterns; no upstream code or dependency reused. No rating changes. Acceptance: `e2e/dec27-workflow.spec.ts`; local combined browser verification pending.

## External references

- [Monica](https://www.monicahq.com/en/features/dashboard/) — **competitive; reviewed 2026-12-27.** Personal relationship dashboard; prioritize recent and overdue contact check-ins with clear status.
- [Dex](https://getdex.com/docs/get-started) — **competitive; reviewed 2026-12-27.** Notes and contact interaction history; keep last-contact and relationship details editable without adding cloud sync.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.


## 2026-12-30 workflow correction

Add one-step undo of an accidental check-in, preserving notes and later explicit date edits; existing Monica and Dex recency/history references inform correctness.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
