---
tool: schedule-poll
name: "Schedule Poll"
classification: utility
subject: "Study & Teaching"
route: /utilities/schedule-poll
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Schedule Poll

## Purpose and users

Compare candidate meeting times through locally stored participant votes.

## 2026-12-15 scoped refinement

Added formula-safe CSV export of candidate times, vote counts, and voter names. Voter matching is now case-insensitive to prevent duplicate votes caused by capitalization. Candidate results have proportional vote bars, a clearer best-match state, and responsive Lycium styling. Persistence waits until the poll is hydrated.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Inline time-option editing preserves votes.

[Polly](https://github.com/manfredsteger/polly/tree/77613683a1240a9ede126d97fa5f8be87c27544b) (MIT) is a reference for scheduling polls. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.
