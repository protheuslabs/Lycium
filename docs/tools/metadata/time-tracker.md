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
