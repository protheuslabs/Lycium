---
tool: writing-clarity
name: "Writing Clarity Check"
classification: utility
subject: "Study & Teaching"
route: /utilities/writing-clarity
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Writing Clarity Check

## Purpose and users

Gives students local feedback on essays and lab reports—Flesch Reading Ease, Flesch-Kincaid grade level, passive voice highlights, hedge/filler words, sentence length alerts, and repeated words—without cloud uploads.

## External references

- [PlainLanguage.gov: Clear Writing Guidelines](https://www.plainlanguage.gov/guidelines/) — Reference principles for active voice and concise academic/technical prose.

## Verified baseline

- Implemented heuristic readability and span annotation in `apps/lycium-web/src/components/Utilities/writingClarityModel.ts`.
- Added highlighted draft preview in `apps/lycium-web/src/components/Utilities/WritingClarityUtility.tsx`.
- 2026-12-15: Filler highlights are now keyboard-operable controls and remove the exact selected occurrence rather than the first matching phrase. Targeted ESLint and whitespace checks pass; full typecheck and rendered review remain pending because local Next compilation stalled and browser transport closed.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/writingClarityModel.test.ts`

## Next review

Inspect light/dark contrast on `<mark>` spans across desktop and mobile viewports.
