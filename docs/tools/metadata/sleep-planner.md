---
tool: sleep-planner
name: "Sleep Cycle Planner"
classification: utility
subject: "General"
route: /utilities/sleep-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Sleep Cycle Planner

## External references

- [Sleep Foundation Sleep Calculator](https://www.sleepfoundation.org/sleep-calculator) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Switch between intended bedtime and wake time, show duration and cycle assumptions; label results as estimates rather than medical recommendations.
- [Sleepopolis Sleep Calculator](https://sleepopolis.com/calculators/sleep/) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Estimate times in either direction from a selected schedule; distinguish next-day versus previous-day results and configurable asleep delay.

## Purpose and users

Estimate bedtimes from a target wake time or wake times from a bedtime, accounting for an asleep buffer.

## 2026-12-15 scoped refinement

The assumed cycle length is user-configurable from 70 to 110 minutes; each estimate updates from that assumption. Results are explicitly labeled estimates, and the previous “Optimal” claim is replaced with “Common duration.” Reworked controls and responsive result cards use Lycium theme tokens.

Verification: targeted ESLint passed without diagnostics; `git diff --check` passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 planner follow-up

Added a minimum estimated duration filter and day labels to distinguish previous-day and next-day times. Estimates remain dependent on the selected cycle length.

[CDC sleep guidance](https://www.cdc.gov/sleep/about/index.html) distinguishes duration needs by age. The filter is user-selected and does not prescribe a duration.

Verification: targeted desktop/mobile browser checks cover the updated workflow.

## 2027-01-01 input validation and recovery

- The existing Sleep Foundation and Sleepopolis workflow references distinguish user-entered bedtime/wake time and delay from calculated estimates. The current deployed tool returned four fabricated midnight-based estimates after clearing the time, and kept showing estimates when the buffer exceeded 60 minutes (desktop/mobile red regression on main 9befc785).
- Preserve an empty time as missing, not midnight; suppress calculated cards until a real clock value is supplied, while explicit midnight still works with the correct prior/next-day label. Keep duration assumptions as editable drafts and reject empty, fractional or out-of-range minute values instead of coercing or clamping them. Recover on valid replacement without navigating away; use actual integer duration for filtering.
- Scoped source edits and model/test creation applied via paired Runium MCP against the pinned base; two model cases passed in Runium, stale revision rejected, checkpoint saved, changed source and untouched CSS verified byte-exact in the scoped export. Standalone desktop/mobile regressions added; full native integration and hosted deployment verification tracked separately. No dependency or rating changes.
