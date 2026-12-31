---
tool: distraction-log
name: "Distraction Log"
classification: utility
subject: "Study & Teaching"
route: /utilities/distraction-log
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Distraction Log

## Purpose and users

Record focus interruptions by category and review patterns over time.

## 2026-12-15 scoped refinement

Added a seven-day/all-time view with category distribution and leading-category summary, plus formula-safe CSV export of the saved log. The summary, filter controls, and ledger now have responsive Lycium styling. Local persistence waits for hydration and new entries use unique IDs.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 cleanup follow-up

Added inline note and category corrections with compact controls. Category summaries recalculate after saving.

[ActivityWatch](https://github.com/ActivityWatch/activitywatch/tree/9e4ec6e0c28d21b333c6b3066fbfb644f75458f2) provides categorized activity summaries (MPL-2.0). Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.

## External references

- [ActivityWatch categorization](https://docs.activitywatch.net/en/latest/features/categorization.html) provides grouped activity evidence; [RescueTime Timesheets reports](https://help.rescuetime.com/article/414-rescuetime-timesheets-reports) documents date/category filtering and filtered export, and [RescueTime offline activities](https://help.rescuetime.com/article/427-getting-started-with-rescuetime-timesheets) documents adding missed activities retrospectively. These are narrower workflow analogues for the manual distraction logger, not claims of automatic tracking or hands-on comparison.
- **Two gaps closed in the candidate:** record or correct the actual local occurrence date/time rather than requiring an immediate log; each row shows its timestamp and the existing seven-day aggregate uses the corrected date. Keep the original full backup CSV, but offer a clearly separate filtered CSV reflecting the selected period/category. Both exports retain existing formula-safe quoting.
- **Acceptance:** production-minified component browser checks in desktop and Pixel 7 log a previous distraction, revise the date outside the rolling window, verify the new summary, check the displayed timestamp, download a real filtered CSV excluding the other category, and reload. Route regression: `e2e/dec25-study-parity.spec.ts`. Hosted CI and actual Pages replay pending.
- Reused native date inputs, existing local storage/category summary and CSV model rather than a general time-tracking integration. No dependency/source adoption or maturity promotion. Next gap: richer period comparisons.

## 2026-12-31 scoped workflow pass

Existing ActivityWatch and RescueTime reference documentation supports correcting categorized historical entries. Source inspection found deletion irreversible and period/category controls could hide an unsaved edit. Undo the most recent removal, including the final entry, preserving identity and chronological order using the existing `localListUndo` primitive. While editing, keep filters and competing entry actions inactive until Save or Cancel, with an explicit instruction. Accepted condition: restore deleted edited data, verify persistence and keep the edit visible until completion. Candidate regression: `e2e/dec31-focus.spec.ts` on desktop and mobile; hosted verification pending. No upstream source/dependency adopted, unchanged maturity. Remaining gap: longer-term undo history and period comparisons.
