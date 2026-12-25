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

## Purpose and users

Estimate bedtimes from a target wake time or wake times from a bedtime, accounting for an asleep buffer.

## 2026-12-15 scoped refinement

The assumed cycle length is user-configurable from 70 to 110 minutes; each estimate updates from that assumption. Results are explicitly labeled estimates, and the previous “Optimal” claim is replaced with “Common duration.” Reworked controls and responsive result cards use Lycium theme tokens.

## 2026-12-25 scoped workflow pass

Each estimate now shows hours asleep and hours in bed, including the fall-asleep buffer. Mode, times, cycle length, and duration filter persist locally. Estimates remain labeled as estimates.

Verification: targeted ESLint passed without diagnostics; `git diff --check` passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 planner follow-up

Added a minimum estimated duration filter and day labels to distinguish previous-day and next-day times. Estimates remain dependent on the selected cycle length.

[CDC sleep guidance](https://www.cdc.gov/sleep/about/index.html) distinguishes duration needs by age. The filter is user-selected and does not prescribe a duration.

Verification: targeted desktop/mobile browser checks cover the updated workflow.
