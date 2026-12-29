---
tool: schedule-poll
name: "Schedule Poll"
classification: utility
subject: "Study & Teaching"
route: /utilities/schedule-poll
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Schedule Poll

## External references

- [Rallly](https://support.rallly.co/polls/create) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Create an availability poll with independent time choices; keep date/time selection and duplicate prevention explicit.
- [Doodle](https://help.doodle.com/en/articles/9457279-how-do-i-participate-in-a-group-poll) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Participants select multiple options; show unique participants separately from total votes.

## Purpose and users

Compare candidate meeting times through locally stored participant votes.

## 2026-12-15 scoped refinement

Added formula-safe CSV export of candidate times, vote counts, and voter names. Voter matching is now case-insensitive to prevent duplicate votes caused by capitalization. Candidate results have proportional vote bars, a clearer best-match state, and responsive Lycium styling. Persistence waits until the poll is hydrated.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Inline time-option editing preserves votes.

[Polly](https://github.com/manfredsteger/polly/tree/77613683a1240a9ede126d97fa5f8be87c27544b) (MIT) is a reference for scheduling polls. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.


## 2026-12-27 scoped workflow improvement

Reference review (first-party docs, not hands-on competitor testing, 2026-12-27): [Rallly](https://support.rallly.co/polls/create) — competitive workflow reference for independent time choices; [Doodle](https://help.doodle.com/en/articles/9457279-how-do-i-participate-in-a-group-poll) — participant-level voting across multiple options.

Prevent duplicate normalized time options when adding or editing; report distinct voting participants even across multiple options. Does not infer non-voters, normalize timezone labels, or support remote voting. Test duplicate add/edit and multi-slot voting.

Implementation decision: small corrections to existing browser-local state, date fields, and export patterns; no upstream code or dependency reused. No rating changes. Acceptance: `e2e/dec27-workflow.spec.ts`; local combined browser verification pending.

## 2026-12-29 bounded workflow correction

Rallly/Doodle existing workflow references: consistent participant identity; repeated internal spaces could count one voter twice within a slot despite normalized participant totals. Normalize names consistently and de-duplicate persisted voter aliases; clear deleted slot edit. No remote voting or authentication.

Implementation: native existing components and storage/model patterns; retained reference-only research, no upstream code copied, new dependency, or maturity/score change. Evidence: source inspection and dedicated browser regression in `e2e/dec29-business.spec.ts`; full integrated verification pending.
