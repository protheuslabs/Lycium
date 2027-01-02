---
tool: writing-clarity
name: "Writing Clarity Check"
classification: utility
subject: "Study & Teaching"
route: /utilities/writing-clarity
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-29
---

# Writing Clarity Check

## Purpose and users

Gives students local feedback on essays and lab reports—Flesch Reading Ease, Flesch-Kincaid grade level, passive voice highlights, hedge/filler words, sentence length alerts, and repeated words—without cloud uploads.

## External references

- [Hemingway Editor readability](https://hemingwayapp.com/help/docs/readability) and [Quick Start](https://hemingwayapp.com/help/docs/quick-start-guide) (competitive/workflow): readability targets and targeted highlights. Keep local heuristic feedback; do not imply full grammar/AI parity.

- [PlainLanguage.gov: Clear Writing Guidelines](https://www.plainlanguage.gov/guidelines/) — Reference principles for active voice and concise academic/technical prose.

- [Grammarly conciseness suggestions](https://www.grammarly.com/blog/product/grammarly-conciseness-suggestions/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Flags unnecessary phrases and passive voice for contextual review; benchmark non-destructive explainable suggestions without promising AI or grammar parity.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Implemented heuristic readability and span annotation in `apps/lycium-web/src/components/Utilities/writingClarityModel.ts`.
- Added highlighted draft preview in `apps/lycium-web/src/components/Utilities/WritingClarityUtility.tsx`.
- 2026-12-15: Filler highlights are now keyboard-operable controls and remove the exact selected occurrence rather than the first matching phrase. Targeted ESLint and whitespace checks pass; full typecheck and rendered review remain pending because local Next compilation stalled and browser transport closed.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/writingClarityModel.test.ts`

## Next review

Inspect light/dark contrast on `<mark>` spans across desktop and mobile viewports.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: An empty draft reported a grade-level checkmark; show unavailable values instead. Clicking one filler phrase collapsed unrelated indentation and spacing across the draft; localize whitespace cleanup to the removed phrase only.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Routine correction to existing local report/annotation; no additional library or downloaded text is required. Existing model data is reused; no code copied.

## 2026-12-29 focused workflow refinement

Punctuation-only lines and tokens no longer inflate word and sentence totals; exact filler removal trims redundant spaces at starts/ends and before punctuation. Existing Grammarly reference supports precise, non-destructive editing; reuse local heuristic model rather than adding a grammar service. Model tests cover both edge cases; browser scenario exercises exact removal. Next: independently review sentence boundary and non-English support; readability remains English-oriented. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.

## 2027-01-02 focused clarity workflow

Existing Hemingway/Grammarly references emphasize contextual review rather than blind rewrites. A filler inside a passive match ("was really conducted") was counted but hidden from the actionable preview; split the overlapping passive annotation so the exact filler can be removed while preserving surrounding text and passive counts. Also expose the existing long-sentence previews with word counts and clear them as a draft is revised; reading time now uses the report's own word count. Deterministic unit regression confirms text preservation and counts, browser cases cover both review workflows. Reuses the existing local heuristic (no external service, no copied source); reference-only. No grammar parity or maturity claim. Next: evaluate sentence abbreviation boundaries and English heuristic limitations.
