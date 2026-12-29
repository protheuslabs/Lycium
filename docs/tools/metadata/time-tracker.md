---
tool: time-tracker
name: "Time Tracker"
classification: utility
subject: "Study & Teaching"
route: /utilities/time-tracker
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Time Tracker

## External references

- [Clockify timer guide](https://clockify.me/help/getting-started/track-your-time-as-regular-user) (competitive benchmark): explicit running timer and start/stop entries; retain a clear active session before logging.
- [Toggl Track Timer Mode](https://support.toggl.com/en-us/article/timer-mode-cv33os/) (workflow benchmark): start and stop a timed action; distinguish active and logged states without requiring an account in Lycium.

Sources checked 2026-12-11 through first-party documentation or public pages. Competitor accessibility, mobile experience, privacy, and relative performance were not independently evaluated.

- [Harvest](https://support.getharvest.com/hc/en-us/articles/360048181892-Tracking-time-Day-view) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Day view supports running timer or retroactive entries with task notes; benchmark later corrections and active versus recorded time labels.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Improvement history

- 2026-12-11: The timer counted interval callbacks rather than elapsed time, and a reload discarded it. Use a saved start timestamp for elapsed time and restore the running session with its labels; completed log format remains browser-local.
- 2026-12-15: Added CSV export for the complete time log, escaping formula-like user text, and a structured active-session/today/total summary. Session history now shows timestamps and duration. Targeted ESLint completed with an existing React hydration-state warning; full typecheck and rendered browser review are pending because the local dev server stalled during compile and the browser transport closed.

## Next review

Evaluate editable entries and simultaneous-tab behavior; not assessed here. No competitive parity or numerical quality rating assigned by this pass. Verify remaining visual, performance and interoperability requirements before deciding maturity.

### Quality dimensions and limits

Reliability, functionality, and mobile usability. Labels, history and active timer are saved only in this browser. Cross-tab behavior, export and accessibility beyond the tested controls remain unverified. No competitive parity assigned.

## 2026-12-16 study tracker refinement

- Added correction of session activity, project and duration. Daily totals now allocate sessions crossing midnight to the correct local days.
- Session actions and inline editing are grouped in each history row.
- Verification — focused model tests, web typecheck, and desktop/mobile browser edit and reload tests passed.

## 2026-12-22 idle date rollover

On the deployed build, desktop and mobile both kept yesterday's Today total after an idle tab crossed local midnight. The timer now refreshes the local date at midnight even when stopped, and on visibility/focus after suspension, without polling while idle. The all-time history stays unchanged and the CSV filename follows the current date. Existing timestamp/overlap and browser storage models are reused; no new dependency or shared timer is needed for this date-rollover repair. Clockify/Toggl references above remain the workflow benchmark. No maturity or rating change; simultaneous-tab writes remain outside this repair.

Verification: idle-midnight regression reproduced against deployed `f6c87e08586bd196df70e81cfc5472fef5e8fb21` in both desktop and mobile Chromium. The local production-mode component build passed six browser cases across both profiles (local midnight, clock jump/focus, and existing suspended timer/reload/logging) and both existing time model unit tests. Full application CI and deployed verification remain required.

## 2026-12-29 bounded workflow correction

Clockify/Toggl existing references: access and correct historical time records; previously only the most recent 15 were editable and deletion was immediate. Added expandable history and same-session undo preserving record and original position. Local storage retained; no multi-tab reconciliation.

Implementation: native existing components and storage/model patterns; retained reference-only research, no upstream code copied, new dependency, or maturity/score change. Evidence: source inspection and dedicated browser regression in `e2e/dec29-business.spec.ts`; full integrated verification pending.
