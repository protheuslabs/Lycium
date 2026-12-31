---
tool: screen-time-journal
name: "Screen Time Journal"
classification: utility
subject: "Study & Teaching"
route: /utilities/screen-time-journal
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Screen Time Journal

## External references

- [RescueTime timesheets reports](https://help.rescuetime.com/article/414-rescuetime-timesheets-reports) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Period-filtered reporting and export; make date scope visible on the export action.
- [ActivityWatch querying data](https://docs.activitywatch.net/en/latest/examples/querying-data.html) — technical/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Period/category analysis; preserve corrected manual dates consistently in summaries and exports. Reference only, not an automatic interception implementation.

## Purpose and users

Log time spent in apps or websites and review usage by category.

## 2026-12-15 scoped refinement

Added 7-day, 30-day, and all-time filters, category totals, and formula-safe CSV export. The date filters use local calendar-day boundaries. Reworked summary, entry form, and ledger for narrow layouts and theme-token consistency; local persistence waits for hydration.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 planner follow-up

Added inline corrections for app, category and duration. Category totals update from the saved entry.

Reference-only comparison with [ActivityWatch](https://github.com/ActivityWatch/activitywatch/tree/9e4ec6e0c28d21b333c6b3066fbfb644f75458f2), MPL-2.0. Category summaries inform the correction workflow. No code reused.

Verification: targeted desktop/mobile browser checks cover the updated workflow.


## 2026-12-27 scoped workflow improvement

Reference review (first-party docs, not hands-on competitor testing, 2026-12-27): [RescueTime](https://help.rescuetime.com/article/414-rescuetime-timesheets-reports) — competitive workflow reference for period-filtered export; [ActivityWatch](https://docs.activitywatch.net/en/latest/examples/querying-data.html) — period/category analysis workflow reference.

Log and correct retrospective usage dates with future-date and invalid-minute validation, and export only the selected date period. Select All for all records. Browser-local manual logging, not automatic interception. Test old/recent entries, actual CSV bytes and date correction.

Implementation decision: small corrections to existing browser-local state, date fields, and export patterns; no upstream code or dependency reused. No rating changes. Acceptance: `e2e/dec27-workflow.spec.ts`; local combined browser verification pending.

## 2026-12-28 static-build date constraint

Reproduced on deployed main: once a browser moves to a later local day than the static HTML build, the date input displays today's value but retains the previous day's `max` attribute, so the native form silently rejects logging. Initialize the browser-local date on hydration and set the native maximum only after hydration; the future-date check and input validation remain intact. A regression forces the browser clock two days beyond the build, checks the value and maximum, logs a record, rejects a future date and verifies persistence. Scoped React SSR baseline regression failed on desktop and Pixel 7; corrected source passed all six affected screen-time cases across both profiles. Full hosted checks and live verification remain pending. No new dependency, catalog, data schema or maturity change.

## 2026-12-31 Daily totals for retrospective usage analysis

Existing RescueTime period reports and pinned ActivityWatch period/category model (MPL-2.0 reference-only) suffice; automatic interception and external infrastructure remain out of scope. Previously the ledger and category summary could not directly answer which logged days were heavier. Expand a daily totals view with reverse chronological totals calculated from the active 7-day/30-day/all-time range; edits and deletions update totals immediately, absent days are not fabricated as zero. No upstream code/dependencies adopted. Next: trend comparison and import/export interoperability remain limited.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
